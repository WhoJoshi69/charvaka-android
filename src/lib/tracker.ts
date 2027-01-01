import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useMemo, useSyncExternalStore } from "react";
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

const PAGE_SIZE = 1000;
const MAX_PAGES = 30;

async function fetchPage(page: number): Promise<TrackerRow[]> {
  const { data, error } = await db
    .from(TABLE)
    .select("*")
    .order("addedAt", { ascending: false, nullsFirst: false })
    // Tie-break on the full primary key so parallel pages never overlap or skip rows.
    .order("listName", { ascending: true })
    .order("tmdbId", { ascending: true })
    .order("mediaType", { ascending: true })
    .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
  if (error) throw new Error(error.message);
  return (data ?? []) as TrackerRow[];
}

/** All rows: count first, then the 1000-row pages in parallel (sequential paging took ~20s for 13k rows). */
async function fetchAllRows(): Promise<TrackerRow[]> {
  const { count, error } = await db.from(TABLE).select("*", { count: "exact", head: true });
  if (error) throw new Error(error.message);
  const pages = Math.min(MAX_PAGES, Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE)));
  const out: TrackerRow[][] = new Array(pages);
  let next = 0;
  const worker = async () => {
    while (next < pages) {
      const i = next++;
      out[i] = await fetchPage(i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(5, pages) }, worker));
  // Rows added between the count and the last page can shift a row across a page edge; drop repeats.
  const seen = new Set<string>();
  return out.flat().filter((r) => {
    const k = `${r.listName}|${r.tmdbId}|${r.mediaType}`;
    return seen.has(k) ? false : (seen.add(k), true);
  });
}

// ---- Local writes that a refetch must not wipe out ----
// A full refetch is ~14 sequential pages and takes seconds. If one is running while the user adds or
// removes a title, it would land with the old rows and erase the optimistic change (the badge flashes
// on, then disappears). So recent writes are kept here and re-applied on top of every fetch until a
// fetch that started after the write was saved has come back.
type LocalWrite =
  | { kind: "add"; row: TrackerRow; savedAt?: number }
  | { kind: "remove"; listName: string; tmdbId: number; mediaType?: DbMediaType; savedAt?: number };
const localWrites = new Map<string, LocalWrite>();
const writeKey = (listName: string, tmdbId: number, mediaType?: DbMediaType | null) =>
  `${listName}|${tmdbId}|${mediaType ?? ""}`;

function applyLocalWrites(rows: TrackerRow[]): TrackerRow[] {
  if (!localWrites.size) return rows;
  let out = rows;
  for (const w of localWrites.values()) {
    if (w.kind === "add") {
      const r = w.row;
      out = [r, ...out.filter((x) => !(x.listName === r.listName && x.tmdbId === r.tmdbId && x.mediaType === r.mediaType))];
    } else {
      out = out.filter(
        (x) => !(x.listName === w.listName && x.tmdbId === w.tmdbId && (!w.mediaType || x.mediaType === w.mediaType)),
      );
    }
  }
  return out;
}

function markSaved(key: string) {
  const w = localWrites.get(key);
  if (w) w.savedAt = Date.now();
}

async function fetchRowsWithLocalWrites(): Promise<TrackerRow[]> {
  const startedAt = Date.now();
  const rows = applyLocalWrites(await fetchAllRows());
  // This fetch already contains every write that was saved before it began; stop re-applying those.
  for (const [k, w] of localWrites) if (w.savedAt && w.savedAt < startedAt) localWrites.delete(k);
  return rows;
}

export function useTrackerRows() {
  return useQuery({
    queryKey: ["tracker"],
    queryFn: fetchRowsWithLocalWrites,
    staleTime: 5 * 60_000,
    refetchInterval: 5 * 60_000,
    // The default deep-compares and copies all ~13k rows on every write: an add shifts every row by
    // one, so nothing matches. Writes below already keep the untouched row objects.
    structuralSharing: false,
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
  /** Keys (see statusKey) of hidden titles; the same Set object until what's hidden changes. */
  hidden: ReadonlySet<string>;
};

const EMPTY: ItemStatus = { watched: false, watchlist: false, dislikedTrailer: false, hidden: false, lists: [] };

function statusKey(tmdbId: number, mediaType: DbMediaType | null) {
  return `${mediaType ?? ""}:${tmdbId}`;
}

type BuiltIndex = Omit<TrackerIndex, never>;

// Every card calls useTracker(), so the index is built once per rows/drafts version and shared,
// instead of each card re-walking all ~13k rows on every change (that froze the UI on each add).
let cached: { rows: TrackerRow[] | undefined; drafts: string[] | undefined; index: BuiltIndex } | null = null;

function buildIndex(data: TrackerRow[] | undefined, drafts: string[] | undefined): BuiltIndex {
  if (cached && cached.rows === data && cached.drafts === drafts) return cached.index;
  const rows = data ?? [];
  const byId = new Map<string, ItemStatus>();
  const listMap = new Map<string, { movies: number; shows: number; total: number }>();
  const hidden = new Set<string>();

  for (const row of rows) {
    const key = statusKey(row.tmdbId, row.mediaType);
    let entry = byId.get(key);
    if (!entry) {
      entry = { watched: false, watchlist: false, dislikedTrailer: false, hidden: false, lists: [] };
      byId.set(key, entry);
    }
    if (row.listName === WATCHED) entry.watched = true;
    else if (row.listName === WATCHLIST) entry.watchlist = true;
    else if (row.listName === DISLIKED_TRAILER) entry.dislikedTrailer = true;
    else if (row.listName === HIDDEN) {
      entry.hidden = true;
      hidden.add(key);
    }
    else entry.lists.push(row.listName);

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

  const prevHidden = cached?.index.hidden;
  const sameHidden = prevHidden?.size === hidden.size && [...hidden].every((k) => prevHidden.has(k));
  const index: BuiltIndex = {
    rows,
    hidden: sameHidden ? prevHidden : hidden,
    status: (tmdbId: number, mediaType?: DbMediaType) => byId.get(statusKey(tmdbId, mediaType ?? null)) ?? EMPTY,
    lists: [...listMap.entries()]
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)),
  };
  cached = { rows: data, drafts, index };
  return index;
}

export function useTracker(): TrackerIndex & { isLoading: boolean } {
  const { data, isLoading } = useTrackerRows();
  const { data: drafts } = useDraftLists();
  return useMemo(() => ({ ...buildIndex(data, drafts), isLoading }), [data, drafts, isLoading]);
}

// ---- Narrow subscriptions ----
// useTracker() re-renders its component on every change to any title. Anything repeated per card uses
// the hooks below instead, which only re-render when the value they return is different.
const rowListeners = new Set<() => void>();
let watchedClient: QueryClient | null = null;
let lastSeenRows: unknown;

function subscribeToRows(qc: QueryClient, onChange: () => void) {
  if (watchedClient !== qc) {
    watchedClient = qc;
    // One cache subscription shared by every card.
    qc.getQueryCache().subscribe(({ query }) => {
      if (query.queryKey[0] !== "tracker" || query.state.data === lastSeenRows) return;
      lastSeenRows = query.state.data;
      rowListeners.forEach((fn) => fn());
    });
  }
  rowListeners.add(onChange);
  return () => {
    rowListeners.delete(onChange);
  };
}

const currentIndex = (qc: QueryClient) =>
  buildIndex(qc.getQueryData<TrackerRow[]>(["tracker"]), qc.getQueryData<string[]>(["draft-lists"]));

function useTrackerValue<T>(read: (index: BuiltIndex) => T): T {
  const qc = useQueryClient();
  const subscribe = useCallback((onChange: () => void) => subscribeToRows(qc, onChange), [qc]);
  const snapshot = () => read(currentIndex(qc));
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

const sameStatus = (a: ItemStatus, b: ItemStatus) =>
  a === b ||
  (a.watched === b.watched &&
    a.watchlist === b.watchlist &&
    a.dislikedTrailer === b.dislikedTrailer &&
    a.hidden === b.hidden &&
    a.lists.length === b.lists.length &&
    a.lists.every((name) => b.lists.includes(name)));

// Each index rebuild makes new status objects; hand out the previous one while it still matches.
const stableStatus = new Map<string, ItemStatus>();

/** One title's status. Re-renders only when this title changes, so use it in cards. */
export function useItemStatus(tmdbId: number, mediaType: DbMediaType): ItemStatus {
  return useTrackerValue((index) => {
    const key = statusKey(tmdbId, mediaType);
    const next = index.status(tmdbId, mediaType);
    const prev = stableStatus.get(key);
    if (prev && sameStatus(prev, next)) return prev;
    stableStatus.set(key, next);
    return next;
  });
}

/** Drops titles the user hid ("not interested") from a discovery feed. */
export function useVisibleItems(items: TmdbItem[] | undefined, kind?: MediaKind) {
  const hidden = useTrackerValue((index) => index.hidden);
  return useMemo(
    () =>
      (items ?? []).filter((i) => {
        const k = kind ?? kindOf(i);
        return !hidden.has(statusKey(i.id, k === "movie" ? "movie" : "show"));
      }),
    [items, kind, hidden],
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
  // In-flight refetches are deliberately not cancelled: cancelling the first load (no data yet) left
  // the app with no rows at all. localWrites re-applies this change on top of whatever they return.
  const snapshot = async () => qc.getQueryData<TrackerRow[]>(["tracker"]);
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
      localWrites.set(writeKey(row.listName, row.tmdbId, row.mediaType), { kind: "add", row });
      const prev = await snapshot();
      setRows((rows) => [
        row,
        ...rows.filter(
          (r) => !(r.listName === row.listName && r.tmdbId === row.tmdbId && r.mediaType === row.mediaType),
        ),
      ]);
      return { prev };
    },
    onSuccess: (row) => markSaved(writeKey(row.listName, row.tmdbId, row.mediaType)),
    onError: (e, row, ctx) => {
      localWrites.delete(writeKey(row.listName, row.tmdbId, row.mediaType));
      rollback(e, row, ctx);
    },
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
      localWrites.set(writeKey(listName, tmdbId, mediaType), { kind: "remove", listName, tmdbId, mediaType });
      const prev = await snapshot();
      setRows((rows) =>
        rows.filter(
          (r) =>
            !(r.listName === listName && r.tmdbId === tmdbId && (!mediaType || r.mediaType === mediaType)),
        ),
      );
      return { prev };
    },
    onSuccess: (v) => markSaved(writeKey(v.listName, v.tmdbId, v.mediaType)),
    onError: (e, v, ctx) => {
      localWrites.delete(writeKey(v.listName, v.tmdbId, v.mediaType));
      rollback(e, v, ctx);
    },
  });

  const deleteList = useMutation({
    mutationFn: async (listName: string) => {
      const { error } = await db.from(TABLE).delete().eq("listName", listName);
      if (error) throw new Error(error.message);
      await draftsActions.write(draftsActions.read().filter((n) => n !== listName));
      return listName;
    },
    onMutate: async (listName) => {
      const prev = await snapshot();
      setRows((rows) => rows.filter((r) => r.listName !== listName));
      return { prev };
    },
    onError: rollback,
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
    onMutate: async ({ from, to }) => {
      const prev = await snapshot();
      setRows((rows) => {
        const moved = rows.filter((r) => r.listName === from).map((r) => ({ ...r, listName: to }));
        const key = (r: TrackerRow) => `${r.tmdbId}|${r.mediaType}`;
        const movedKeys = new Set(moved.map(key));
        return [
          ...moved,
          ...rows.filter((r) => r.listName !== from && !(r.listName === to && movedKeys.has(key(r)))),
        ];
      });
      return { prev };
    },
    onError: rollback,
  });

  const createList = async (name: string) => {
    await draftsActions.write([...draftsActions.read(), name]);
    qc.setQueryData<TrackerRow[]>(["tracker"], (prev) => prev ?? []);
  };

  return { add, remove, deleteList, renameList, createList };
}
