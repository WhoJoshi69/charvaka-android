import { kindOf, searchMulti, titleOf, yearOf, type MediaKind, type TmdbItem } from "@/lib/tmdb";

/** A TMDB title with its kind, as matched from a name + year scraped off another site. */
export type MatchedItem = TmdbItem & { kind: MediaKind };

export const normTitle = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

/** Best TMDB movie/show for a name and (optional) year; null when nothing plausible comes back. */
export async function matchTitle(title: string, year: string | number | null): Promise<MatchedItem | null> {
  const y = year == null ? null : String(year);
  const results = (await searchMulti(title)).results.filter((r) => r.media_type === "movie" || r.media_type === "tv");
  const sameYear = (r: TmdbItem) => y != null && String(yearOf(r)) === y;
  const sameName = (r: TmdbItem) => normTitle(titleOf(r)) === normTitle(title);
  const match =
    results.find((r) => sameName(r) && sameYear(r)) ?? results.find(sameYear) ?? results.find(sameName) ?? results[0];
  return match ? { ...match, kind: kindOf(match) } : null;
}

/** Shared query options so every screen reuses (and persists) the same match for a title. */
export const matchQuery = (title: string, year: string | number | null) => ({
  queryKey: ["tmdb-match", title, year == null ? "" : String(year)] as const,
  queryFn: () => matchTitle(title, year),
  staleTime: 7 * 24 * 60 * 60_000,
  gcTime: 7 * 24 * 60 * 60_000,
});
