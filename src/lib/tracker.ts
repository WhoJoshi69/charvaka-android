import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useMemo } from "react";
import { db, TABLE } from "./db";
import { dateOf, kindOf, titleOf, yearOf, type MediaKind, type TmdbItem } from "./tmdb";

export type DbMediaType = "movie" | "show" | "episode";

export type TrackerRow = {
  addedAt: string | null;
  mediaType: DbMediaType | null;
  listName: string;
  title: string | null;
  tmdbId: number;
  tmdbShowId: number | null;
  seasonNumber: number | null;
  episodeNumber: number | null;
  imdbId: string | null;
  year: number | null;
  releaseDate: string | null;
  userRating: number | null;
  tmdbRating: number | null;
  url: string | null;
};

export const WATCHED = "watched";
export const WATCHLIST = "watchlist";
// Same list name the web app uses, so both apps read and write the same rows.
export const DISLIKED_TRAILER = "didn't like the trailer";
// "Not interested": hidden titles are kept out of the discovery rows. Same list name as the web app.
export const HIDDEN = "hide";
export const isCustomList = (name: string) =>
  name !== WATCHED && name !== WATCHLIST && name !== DISLIKED_TRAILER && name !== HIDDEN;

const DRAFTS_KEY = "tracker:draft-lists";

export const draftLists = {
  async read(): Promise<string[]> {
    try {
      return JSON.parse((await AsyncStorage.getItem(DRAFTS_KEY)) ?? "[]") as string[];
    } catch {
      return [];
    }
  },
  async write(names: string[]) {
    await AsyncStorage.setItem(DRAFTS_KEY, JSON.stringify([...new Set(names)]));
  },
};

export function useDraftLists() {
  return useQuery({
    queryKey: ["draft-lists"],
    queryFn: () => draftLists.read(),
    staleTime: Infinity,
  });
}

function useDraftListsActions() {
  const qc = useQueryClient();
  const write = async (names: string[]) => {
    const deduped = [...new Set(names)];
    await draftLists.write(deduped);
    qc.setQueryData(["draft-lists"], deduped);
  };
  const read = (): string[] => qc.getQueryData<string[]>(["draft-lists"]) ?? [];
  return { read, write };
}

async function fetchAllRows(): Promise<TrackerRow[]> {
  const size = 1000;
  const out: TrackerRow[] = [];
  for (let page = 0; page < 30; page++) {
    const { data, error } = await db
      .from(TABLE)
      .select("*")
      .order("addedAt", { ascending: false, nullsFirst: false })
      .range(page * size, page * size + size - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as TrackerRow[];
    out.push(...rows);
    if (rows.length < size) break;
  }
  return out;
}

export function useTrackerRows() {
  return useQuery({
    queryKey: ["tracker"],
    queryFn: fetchAllRows,
    staleTime: 5 * 60_000,
    refetchInterval: 5 * 60_000,
  });
}

export type ItemStatus = {
  watched: boolean;
  watchlist: boolean;
  dislikedTrailer: boolean;
  hidden: boolean;
  lists: string[];
};

export type TrackerIndex = {
  rows: TrackerRow[];
  status: (tmdbId: number, mediaType?: DbMediaType) => ItemStatus;
  lists: { name: string; movies: number; shows: number; total: number; poster?: TrackerRow }[];
};

const EMPTY: ItemStatus = { watched: false, watchlist: false, dislikedTrailer: false, hidden: false, lists: [] };

function statusKey(tmdbId: number, mediaType: DbMediaType | null) {
  return `${mediaType ?? ""}:${tmdbId}`;
}

export function useTracker(): TrackerIndex & { isLoading: boolean } {
  const { data, isLoading } = useTrackerRows();
  const { data: drafts } = useDraftLists();

  return useMemo(() => {
    const rows = data ?? [];
    const byId = new Map<string, ItemStatus>();
    const listMap = new Map<string, { movies: number; shows: number; total: number }>();

    for (const row of rows) {
      const key = statusKey(row.tmdbId, row.mediaType);
      const entry = byId.get(key) ?? { watched: false, watchlist: false, dislikedTrailer: false, hidden: false, lists: [] };
      if (row.listName === WATCHED) entry.watched = true;
      else if (row.listName === WATCHLIST) entry.watchlist = true;
      else if (row.listName === DISLIKED_TRAILER) entry.dislikedTrailer = true;
      else if (row.listName === HIDDEN) entry.hidden = true;
      else entry.lists.push(row.listName);
      byId.set(key, entry);

      if (isCustomList(row.listName)) {
        const l = listMap.get(row.listName) ?? { movies: 0, shows: 0, total: 0 };
        if (row.mediaType === "movie") l.movies++;
        else l.shows++;
        l.total++;
        listMap.set(row.listName, l);
      }
    }

    for (const name of drafts ?? []) {
      if (!listMap.has(name)) listMap.set(name, { movies: 0, shows: 0, total: 0 });
    }

    return {
      rows,
      isLoading,
      status: (tmdbId: number, mediaType?: DbMediaType) => byId.get(statusKey(tmdbId, mediaType ?? null)) ?? EMPTY,
      lists: [...listMap.entries()]
        .map(([name, v]) => ({ name, ...v }))
        .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)),
    };
  }, [data, isLoading, drafts]);
}

/** Drops titles the user hid ("not interested") from a discovery feed. */
export function useVisibleItems(items: TmdbItem[] | undefined, kind?: MediaKind) {
  const { status } = useTracker();
  return useMemo(
    () =>
      (items ?? []).filter((i) => {
        const k = kind ?? kindOf(i);
        return !status(i.id, k === "movie" ? "movie" : "show").hidden;
      }),
    [items, kind, status],
  );
}

export function rowFromItem(item: TmdbItem, kind: MediaKind, listName: string): TrackerRow {
  const release = dateOf(item);
  return {
    addedAt: new Date().toISOString(),
    mediaType: kind === "movie" ? "movie" : "show",
    listName,
    title: titleOf(item),
    tmdbId: item.id,
    tmdbShowId: kind === "tv" ? item.id : null,
    seasonNumber: null,
    episodeNumber: null,
    imdbId: null,
    year: yearOf(item),
    releaseDate: release || null,
    userRating: null,
    tmdbRating: item.vote_average ? Math.round(item.vote_average * 10) : null,
    url: `https://www.themoviedb.org/${kind}/${item.id}`,
  };
}

export function rowFromEpisode(
  episode: { id: number; name: string; season_number: number; episode_number: number; air_date: string | null; vote_average?: number },
  show: { id: number; name?: string; title?: string },
  listName: string,
): TrackerRow {
  return {
    addedAt: new Date().toISOString(),
    mediaType: "episode",
    listName,
    title: `${show.name ?? show.title ?? "Show"} — ${episode.name}`,
    tmdbId: episode.id,
    tmdbShowId: show.id,
    seasonNumber: episode.season_number,
    episodeNumber: episode.episode_number,
    imdbId: null,
    year: episode.air_date ? Number(episode.air_date.slice(0, 4)) : null,
    releaseDate: episode.air_date,
    userRating: null,
    tmdbRating: episode.vote_average ? Math.round(episode.vote_average * 10) : null,
    url: `https://www.themoviedb.org/tv/${show.id}/season/${episode.season_number}/episode/${episode.episode_number}`,
  };
}

export function useTrackerActions() {
  const qc = useQueryClient();
  const draftsActions = useDraftListsActions();
  const setRows = (updater: (rows: TrackerRow[]) => TrackerRow[]) =>
    qc.setQueryData<TrackerRow[]>(["tracker"], (prev) => updater(prev ?? []));

  // Optimistic: apply to the cache immediately so badges/buttons flip on tap, roll back on failure.
  const snapshot = async () => {
    await qc.cancelQueries({ queryKey: ["tracker"] });
    return qc.getQueryData<TrackerRow[]>(["tracker"]);
  };
  const rollback = (_e: unknown, _v: unknown, ctx?: { prev?: TrackerRow[] }) => {
    if (ctx?.prev) qc.setQueryData(["tracker"], ctx.prev);
  };

  const add = useMutation({
    mutationFn: async (row: TrackerRow) => {
      const { error } = await db.from(TABLE).upsert(row, { onConflict: "listName,tmdbId,mediaType" });
      if (error) throw new Error(error.message);
      return row;
    },
    onMutate: async (row) => {
      const prev = await snapshot();
      setRows((rows) => [
        row,
        ...rows.filter(
          (r) => !(r.listName === row.listName && r.tmdbId === row.tmdbId && r.mediaType === row.mediaType),
        ),
      ]);
      return { prev };
    },
    onError: rollback,
  });

  const remove = useMutation({
    mutationFn: async ({
      listName,
      tmdbId,
      mediaType,
    }: {
      listName: string;
      tmdbId: number;
      mediaType?: DbMediaType;
    }) => {
      let query = db.from(TABLE).delete().eq("listName", listName).eq("tmdbId", tmdbId);
      if (mediaType) query = query.eq("mediaType", mediaType);
      const { error } = await query;
      if (error) throw new Error(error.message);
      return { listName, tmdbId, mediaType };
    },
    onMutate: async ({ listName, tmdbId, mediaType }) => {
      const prev = await snapshot();
      setRows((rows) =>
        rows.filter(
          (r) =>
            !(r.listName === listName && r.tmdbId === tmdbId && (!mediaType || r.mediaType === mediaType)),
        ),
      );
      return { prev };
    },
    onError: rollback,
  });

  const deleteList = useMutation({
    mutationFn: async (listName: string) => {
      const { error } = await db.from(TABLE).delete().eq("listName", listName);
      if (error) throw new Error(error.message);
      await draftsActions.write(draftsActions.read().filter((n) => n !== listName));
      return listName;
    },
    onSuccess: (listName) => setRows((rows) => rows.filter((r) => r.listName !== listName)),
  });

  const renameList = useMutation({
    mutationFn: async ({ from, to }: { from: string; to: string }) => {
      const { data, error } = await db.from(TABLE).select("*").eq("listName", from);
      if (error) throw new Error(error.message);
      const rows = ((data ?? []) as TrackerRow[]).map((r) => ({ ...r, listName: to }));
      if (rows.length) {
        const ins = await db.from(TABLE).upsert(rows, { onConflict: "listName,tmdbId,mediaType" });
        if (ins.error) throw new Error(ins.error.message);
        const del = await db.from(TABLE).delete().eq("listName", from);
        if (del.error) throw new Error(del.error.message);
      }
      await draftsActions.write([...draftsActions.read().filter((n) => n !== from), to]);
      return { from, to, rows };
    },
    onSuccess: ({ from, to, rows }) =>
      setRows((prev) => [...rows, ...prev.filter((r) => r.listName !== from && r.listName !== to)]),
  });

  const createList = async (name: string) => {
    await draftsActions.write([...draftsActions.read(), name]);
    qc.setQueryData<TrackerRow[]>(["tracker"], (prev) => prev ?? []);
  };

  return { add, remove, deleteList, renameList, createList };
}
