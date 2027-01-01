import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

import { db, TABLE } from "./db";
import { getSeason, tmdb, type TmdbItem, type TvDetails } from "./tmdb";
import {
  HIDDEN,
  WATCHED,
  rowFromEpisode,
  useTracker,
  type DbMediaType,
  type TrackerIndex,
  type TrackerRow,
} from "./tracker";

export const CYCLE_SETTINGS_TABLE = "cycle_settings";
export const CYCLES_TABLE = "cycles";
const SETTINGS_ID = "default";

// ---------- types ----------

export type StepKind = "movies" | "show" | "standups";

export type CycleStep = {
  id: string;
  kind: StepKind;
  /** movies/standups: how many picks; show: how many seasons per cycle */
  count: number;
  /** tracker list to draw random picks from (movies/standups only) */
  source: string;
};

export type CycleShowSeason = { n: number; episodes: number; name: string };

export type CycleShow = {
  tmdbId: number;
  title: string;
  poster: string | null;
  backdrop: string | null;
  seasons: CycleShowSeason[];
};

export type CycleSettings = {
  id: string;
  steps: CycleStep[];
  show: CycleShow | null;
  next_season: number;
  updated_at?: string;
};

export type CycleItem = {
  key: string;
  stepId: string;
  kind: "movie" | "standup" | "season";
  tmdbId: number;
  mediaType: "movie" | "show";
  title: string;
  poster: string | null;
  backdrop?: string | null;
  year: number | null;
  /** season items only */
  seasonNumber?: number;
  episodeCount?: number;
  totalSeasons?: number;
};

export type Cycle = {
  id: number;
  number: number;
  status: "active" | "completed";
  steps: CycleStep[];
  items: CycleItem[];
  created_at: string;
  completed_at: string | null;
};

export const STEP_META: Record<StepKind, { label: string; noun: string; plural: string }> = {
  movies: { label: "Movies", noun: "movie", plural: "movies" },
  show: { label: "TV Season", noun: "season", plural: "seasons" },
  standups: { label: "Stand-up", noun: "special", plural: "specials" },
};

export const DEFAULT_STEPS: CycleStep[] = [
  { id: "movies", kind: "movies", count: 10, source: "watchlist" },
  { id: "show", kind: "show", count: 1, source: "" },
  { id: "standups", kind: "standups", count: 5, source: "Stand Up" },
];

const DEFAULT_SETTINGS: CycleSettings = {
  id: SETTINGS_ID,
  steps: DEFAULT_STEPS,
  show: null,
  next_season: 1,
};

export const newStepId = () => Math.random().toString(36).slice(2, 9);

// ---------- queries ----------

export function useCycleSettings() {
  return useQuery({
    queryKey: ["cycle-settings"],
    queryFn: async (): Promise<CycleSettings> => {
      const { data, error } = await db
        .from(CYCLE_SETTINGS_TABLE)
        .select("*")
        .eq("id", SETTINGS_ID)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return DEFAULT_SETTINGS;
      const s = data as CycleSettings;
      return { ...s, steps: s.steps?.length ? s.steps : DEFAULT_STEPS };
    },
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
}

export function useCycles() {
  return useQuery({
    queryKey: ["cycles"],
    queryFn: async (): Promise<Cycle[]> => {
      const { data, error } = await db
        .from(CYCLES_TABLE)
        .select("*")
        .order("number", { ascending: false })
        .limit(200);
      if (error) throw new Error(error.message);
      return (data ?? []) as Cycle[];
    },
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
}

// ---------- progress (derived from watch_tracker) ----------

export type ItemProgress = { done: boolean; watched: number; total: number };

export function useCycleProgress(items: CycleItem[]) {
  const tracker = useTracker();
  return useMemo(() => {
    const seasonCounts = new Map<string, Set<number>>();
    for (const r of tracker.rows) {
      if (r.listName !== WATCHED || r.mediaType !== "episode" || !r.tmdbShowId) continue;
      const key = `${r.tmdbShowId}:${r.seasonNumber}`;
      const set = seasonCounts.get(key) ?? new Set<number>();
      set.add(r.episodeNumber ?? r.tmdbId);
      seasonCounts.set(key, set);
    }

    const byKey = new Map<string, ItemProgress>();
    for (const item of items) {
      if (item.kind === "season") {
        const total = item.episodeCount ?? 0;
        const watched = Math.min(
          seasonCounts.get(`${item.tmdbId}:${item.seasonNumber}`)?.size ?? 0,
          total || Infinity,
        );
        byKey.set(item.key, { done: total > 0 && watched >= total, watched, total });
      } else {
        const done = tracker.status(item.tmdbId, item.mediaType).watched;
        byKey.set(item.key, { done, watched: done ? 1 : 0, total: 1 });
      }
    }

    const done = items.filter((i) => byKey.get(i.key)?.done).length;
    return {
      isLoading: tracker.isLoading,
      of: (key: string): ItemProgress => byKey.get(key) ?? { done: false, watched: 0, total: 1 },
      done,
      total: items.length,
      complete: items.length > 0 && done === items.length,
    };
  }, [tracker, items]);
}

export type StepProgress = {
  state: "done" | "active" | "upcoming";
  done: number;
  total: number;
  /** 0–1, counting part-watched seasons by episode */
  fraction: number;
};

/** Per-step progress; the active step is the first one with something left to watch. */
export function stepStates(
  steps: CycleStep[],
  items: CycleItem[],
  of: (key: string) => ItemProgress,
): Record<string, StepProgress> {
  const out: Record<string, StepProgress> = {};
  let activeFound = false;
  for (const step of steps) {
    const own = items.filter((i) => i.stepId === step.id).map((i) => of(i.key));
    const done = own.filter((p) => p.done).length;
    let state: StepProgress["state"] = "upcoming";
    if (own.length && done === own.length) state = "done";
    else if (own.length && !activeFound) {
      state = "active";
      activeFound = true;
    }
    out[step.id] = {
      state,
      done,
      total: own.length || (step.kind === "show" ? step.count : 0),
      fraction: own.length
        ? own.reduce((sum, p) => sum + (p.total ? p.watched / p.total : 0), 0) / own.length
        : 0,
    };
  }
  return out;
}

// ---------- generation ----------

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j] as T, a[i] as T];
  }
  return a;
}

type Details = TmdbItem & { number_of_seasons?: number };

async function hydrate(row: TrackerRow, stepId: string, kind: "movie" | "standup") {
  const mediaType: "movie" | "show" = row.mediaType === "show" ? "show" : "movie";
  let d: Details | null = null;
  try {
    d = await tmdb<Details>(`/${mediaType === "movie" ? "movie" : "tv"}/${row.tmdbId}`);
  } catch {
    d = null;
  }
  const date = d?.release_date ?? d?.first_air_date;
  return {
    key: `${stepId}:${mediaType}:${row.tmdbId}`,
    stepId,
    kind,
    tmdbId: row.tmdbId,
    mediaType,
    title: row.title ?? d?.title ?? d?.name ?? "Untitled",
    poster: d?.poster_path ?? null,
    backdrop: d?.backdrop_path ?? null,
    year: row.year ?? (date ? Number(date.slice(0, 4)) : null),
  } satisfies CycleItem;
}

/** Random unwatched picks from a tracker list. */
export function poolFor(
  step: CycleStep,
  tracker: Pick<TrackerIndex, "rows" | "status">,
  exclude: Set<string>,
) {
  const seen = new Set<string>();
  return tracker.rows.filter((r) => {
    if (r.listName !== step.source) return false;
    if (step.kind === "movies" && r.mediaType !== "movie") return false;
    if (r.mediaType === "episode") return false;
    const mt = r.mediaType as DbMediaType;
    const id = `${mt}:${r.tmdbId}`;
    if (seen.has(id) || exclude.has(id)) return false;
    seen.add(id);
    const s = tracker.status(r.tmdbId, mt);
    return !s.watched && !s.hidden;
  });
}

async function pickFromList(
  step: CycleStep,
  tracker: Pick<TrackerIndex, "rows" | "status">,
  exclude: Set<string>,
  count = step.count,
) {
  const picks = shuffle(poolFor(step, tracker, exclude)).slice(0, count);
  return Promise.all(
    picks.map((r) => hydrate(r, step.id, step.kind === "standups" ? "standup" : "movie")),
  );
}

function seasonItems(step: CycleStep, show: CycleShow | null, from: number): CycleItem[] {
  if (!show) return [];
  const out: CycleItem[] = [];
  const total = show.seasons.length ? Math.max(...show.seasons.map((s) => s.n)) : 0;
  for (let n = from; n < from + step.count; n++) {
    const season = show.seasons.find((s) => s.n === n);
    if (!season) break;
    out.push({
      key: `${step.id}:season:${show.tmdbId}:${n}`,
      stepId: step.id,
      kind: "season",
      tmdbId: show.tmdbId,
      mediaType: "show",
      title: show.title,
      poster: show.poster,
      backdrop: show.backdrop,
      year: null,
      seasonNumber: n,
      episodeCount: season.episodes,
      totalSeasons: total,
    });
  }
  return out;
}

export async function fetchCycleShow(tmdbId: number): Promise<CycleShow> {
  const tv = await tmdb<TvDetails>(`/tv/${tmdbId}`);
  return {
    tmdbId,
    title: tv.name ?? tv.title ?? "Untitled",
    poster: tv.poster_path ?? null,
    backdrop: tv.backdrop_path ?? null,
    seasons: (tv.seasons ?? [])
      .filter((s) => s.season_number > 0 && s.episode_count > 0)
      .map((s) => ({ n: s.season_number, episodes: s.episode_count, name: s.name })),
  };
}

async function buildItems(settings: CycleSettings, tracker: Pick<TrackerIndex, "rows" | "status">) {
  const exclude = new Set<string>();
  const items: CycleItem[] = [];
  for (const step of settings.steps) {
    if (step.kind === "show") {
      items.push(...seasonItems(step, settings.show, settings.next_season));
    } else {
      const picks = await pickFromList(step, tracker, exclude);
      picks.forEach((p) => exclude.add(`${p.mediaType}:${p.tmdbId}`));
      items.push(...picks);
    }
  }
  return items;
}

// ---------- mutations ----------

export function useCycleActions() {
  const qc = useQueryClient();
  const tracker = useTracker();

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["cycles"] });
    qc.invalidateQueries({ queryKey: ["cycle-settings"] });
  };

  const writeSettings = async (s: CycleSettings) => {
    const { error } = await db.from(CYCLE_SETTINGS_TABLE).upsert({
      id: SETTINGS_ID,
      steps: s.steps,
      show: s.show,
      next_season: s.next_season,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    qc.setQueryData(["cycle-settings"], s);
  };

  const updateCycle = async (id: number, patch: Partial<Cycle>) => {
    const { error } = await db.from(CYCLES_TABLE).update(patch).eq("id", id);
    if (error) throw new Error(error.message);
    qc.setQueryData<Cycle[]>(["cycles"], (prev) =>
      (prev ?? []).map((c) => (c.id === id ? { ...c, ...patch } : c)),
    );
  };

  const generate = useMutation({
    mutationFn: async ({ settings, number }: { settings: CycleSettings; number: number }) => {
      const items = await buildItems(settings, tracker);
      const { data, error } = await db
        .from(CYCLES_TABLE)
        .insert({ number, status: "active", steps: settings.steps, items })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data as Cycle;
    },
    onSuccess: (cycle) =>
      qc.setQueryData<Cycle[]>(["cycles"], (prev) => [
        cycle,
        ...(prev ?? []).filter((c) => c.id !== cycle.id),
      ]),
  });

  /** Rebuild the active cycle in place from (possibly edited) settings. */
  const regenerate = useMutation({
    mutationFn: async ({ cycle, settings }: { cycle: Cycle; settings: CycleSettings }) => {
      const items = await buildItems(settings, tracker);
      await updateCycle(cycle.id, { items, steps: settings.steps });
    },
  });

  const saveSettings = useMutation({ mutationFn: writeSettings });

  /** Swap one movie/standup for another random unwatched pick from the same list. */
  const reroll = useMutation({
    mutationFn: async ({ cycle, item }: { cycle: Cycle; item: CycleItem }) => {
      const step = cycle.steps.find((s) => s.id === item.stepId);
      if (!step) throw new Error("Step no longer exists");
      const exclude = new Set(cycle.items.map((i) => `${i.mediaType}:${i.tmdbId}`));
      const [pick] = await pickFromList(step, tracker, exclude, 1);
      if (!pick) throw new Error(`Nothing else left in “${step.source}”`);
      await updateCycle(cycle.id, {
        items: cycle.items.map((i) => (i.key === item.key ? pick : i)),
      });
      return pick;
    },
  });

  /** Pick (or change) the TV show; fills the active cycle's season slots. */
  const setShow = useMutation({
    mutationFn: async ({
      tmdbId,
      startSeason,
      settings,
      cycle,
    }: {
      tmdbId: number;
      startSeason: number;
      settings: CycleSettings;
      cycle: Cycle | null;
    }) => {
      const show = await fetchCycleShow(tmdbId);
      if (!show.seasons.length) throw new Error("That show has no seasons on TMDB");
      const next: CycleSettings = { ...settings, show, next_season: startSeason };
      await writeSettings(next);
      if (cycle) {
        const items: CycleItem[] = [];
        for (const step of cycle.steps) {
          if (step.kind === "show") items.push(...seasonItems(step, show, startSeason));
          else items.push(...cycle.items.filter((i) => i.stepId === step.id));
        }
        await updateCycle(cycle.id, { items });
      }
      return show;
    },
  });

  /** Close the active cycle, advance the show, and open the next one. */
  const complete = useMutation({
    mutationFn: async ({ cycle, settings }: { cycle: Cycle; settings: CycleSettings }) => {
      await updateCycle(cycle.id, { status: "completed", completed_at: new Date().toISOString() });
      const seasonsDone = cycle.items.filter((i) => i.kind === "season");
      let next: CycleSettings = settings;
      if (settings.show && seasonsDone.length) {
        const last = Math.max(...seasonsDone.map((i) => i.seasonNumber ?? 0));
        const maxSeason = Math.max(...settings.show.seasons.map((s) => s.n));
        next =
          last >= maxSeason
            ? { ...settings, show: null, next_season: 1 }
            : { ...settings, next_season: last + 1 };
        await writeSettings(next);
      }
      const items = await buildItems(next, tracker);
      const { data, error } = await db
        .from(CYCLES_TABLE)
        .insert({ number: cycle.number + 1, status: "active", steps: next.steps, items })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return { cycle: data as Cycle, showFinished: !next.show && !!settings.show };
    },
    onSuccess: invalidate,
  });

  /** Mark every episode of a season as watched in one batch. */
  const markSeasonWatched = useMutation({
    mutationFn: async (item: CycleItem) => {
      if (item.seasonNumber == null) return;
      const season = await getSeason(item.tmdbId, item.seasonNumber);
      const rows = season.episodes.map((e) =>
        rowFromEpisode(e, { id: item.tmdbId, name: item.title }, WATCHED),
      );
      if (!rows.length) return;
      const { error } = await db
        .from(TABLE)
        .upsert(rows, { onConflict: "listName,tmdbId,mediaType" });
      if (error) throw new Error(error.message);
      qc.setQueryData<TrackerRow[]>(["tracker"], (prev) => {
        const ids = new Set(rows.map((r) => r.tmdbId));
        return [
          ...rows,
          ...(prev ?? []).filter(
            (r) => !(r.listName === WATCHED && r.mediaType === "episode" && ids.has(r.tmdbId)),
          ),
        ];
      });
    },
  });

  return {
    generate,
    regenerate,
    saveSettings,
    reroll,
    setShow,
    complete,
    markSeasonWatched,
  };
}

export const isPickable = (name: string) => name !== WATCHED && name !== HIDDEN;
