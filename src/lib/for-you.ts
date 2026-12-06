// "For you": new titles from the user's favourite people that aren't in any of their lists yet.
// Same rules as the web app's /tracker page. The merged result is one small query so it can be
// saved to the local cache and shown instantly on launch, instead of re-fetching every person.
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

import { useFavoriteActors, type FavoriteActorRow } from "./favorites";
import { dateOf, getPerson, kindOf, type MediaKind, type TmdbItem } from "./tmdb";
import { useTracker } from "./tracker";

/** Only titles from this date on count as "new" (matches the web app). */
const CUTOFF = "2026-01-01";
// Talk shows and news: guest appearances there aren't something to watch.
const SKIP_GENRES = new Set([10767, 10763]);
const SELF_ROLE = /^(self|himself|herself|themselves)\b/i;

export type ForYouItem = TmdbItem & { kind: MediaKind; favouriteNames: string[] };

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>) {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

async function buildForYou(qc: QueryClient, actors: FavoriteActorRow[]): Promise<ForYouItem[]> {
  const people = await mapLimit(actors, 6, (a) =>
    qc
      .fetchQuery({ queryKey: ["person", a.actor_id], queryFn: () => getPerson(a.actor_id), staleTime: 30 * 60_000 })
      .catch(() => null),
  );

  const byKey = new Map<string, ForYouItem>();
  people.forEach((person, i) => {
    const credits = person?.combined_credits;
    if (!credits) return;
    const name = actors[i].actor_name;
    for (const c of [...credits.cast, ...credits.crew]) {
      const date = dateOf(c);
      if (date && date < CUTOFF) continue;
      if (c.genre_ids?.some((g) => SKIP_GENRES.has(g))) continue;
      if (c.character && SELF_ROLE.test(c.character)) continue;
      const kind = kindOf(c);
      const key = `${kind}-${c.id}`;
      const existing = byKey.get(key);
      if (existing) {
        if (!existing.favouriteNames.includes(name)) existing.favouriteNames.push(name);
        continue;
      }
      // Keep only what the cards need; the full credit objects are large.
      byKey.set(key, {
        id: c.id,
        kind,
        media_type: kind,
        title: c.title,
        name: c.name,
        poster_path: c.poster_path,
        backdrop_path: c.backdrop_path,
        vote_average: c.vote_average,
        vote_count: c.vote_count,
        release_date: c.release_date,
        first_air_date: c.first_air_date,
        genre_ids: c.genre_ids,
        original_language: c.original_language,
        favouriteNames: [name],
      });
    }
  });
  return [...byKey.values()];
}

export function useForYou() {
  const qc = useQueryClient();
  const { rows: actors, isLoading: actorsLoading } = useFavoriteActors();
  const ids = actors.map((a) => a.actor_id).sort((a, b) => a - b).join(",");

  const query = useQuery({
    queryKey: ["for-you", ids],
    queryFn: () => buildForYou(qc, actors),
    enabled: !actorsLoading && actors.length > 0,
    staleTime: 6 * 60 * 60_000,
    // While the favourites list changes, keep showing the previous result instead of a spinner.
    placeholderData: (prev) => prev,
  });

  const { status } = useTracker();
  const items = useMemo(
    () =>
      (query.data ?? []).filter((item) => {
        const s = status(item.id, item.kind === "movie" ? "movie" : "show");
        return !s.watched && !s.watchlist && !s.hidden && !s.dislikedTrailer && !s.lists.length;
      }),
    [query.data, status],
  );

  return {
    items,
    hasFavourites: actors.length > 0,
    isLoading: actorsLoading || (actors.length > 0 && query.isLoading),
    isFetching: query.isFetching,
    /** Pull-to-refresh: re-download everyone's credits, not just re-merge the cached ones. */
    refresh: async () => {
      await qc.invalidateQueries({ queryKey: ["person"], refetchType: "none" });
      await query.refetch();
    },
  };
}

export const isReleased = (item: TmdbItem) => {
  const d = dateOf(item);
  return !!d && d <= new Date().toISOString().slice(0, 10);
};
