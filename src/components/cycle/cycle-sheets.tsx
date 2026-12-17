import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowLeft, ArrowUp, Check, Minus, Plus, Search, Trash2, Tv } from "lucide-react-native";

import { ActionSheet } from "@/components/ui/action-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { haptics } from "@/lib/haptics";
import { IMG, tmdb, yearOf, type Paged, type TmdbItem } from "@/lib/tmdb";
import { toast } from "@/lib/toast";
import { WATCHED, WATCHLIST, useTracker } from "@/lib/tracker";
import {
  STEP_META,
  fetchCycleShow,
  newStepId,
  useCycleActions,
  type Cycle,
  type CycleSettings,
  type CycleStep,
  type StepKind,
} from "@/lib/cycle";

function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

function Chip({ label, active, onPress, disabled }: { label: string; active?: boolean; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        haptics.select();
        onPress();
      }}
      style={[styles.chip, active && styles.chipActive, disabled && { opacity: 0.35 }]}
    >
      <ThemedText
        style={{
          fontSize: 13,
          fontFamily: fonts.sansMedium,
          color: active ? colors.primaryMutedForeground : colors.foreground,
          textTransform: "capitalize",
        }}
      >
        {label}
      </ThemedText>
    </Pressable>
  );
}

// ---------- show picker ----------

export function ShowPickerSheet({
  open,
  onOpenChange,
  settings,
  cycle,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: CycleSettings;
  cycle: Cycle | null;
}) {
  const [q, setQ] = useState("");
  const [chosen, setChosen] = useState<{ id: number; name: string } | null>(null);
  const [startSeason, setStartSeason] = useState<number | null>(null);
  const dq = useDebounced(q.trim());
  const { rows } = useTracker();
  const { setShow } = useCycleActions();

  useEffect(() => {
    if (!open) {
      setQ("");
      setChosen(null);
      setStartSeason(null);
    }
  }, [open]);

  const suggestions = useMemo(() => {
    const seen = new Set<number>();
    return rows
      .filter((r) => r.mediaType === "show" && r.listName !== WATCHED && r.title)
      .filter((r) => (seen.has(r.tmdbId) ? false : (seen.add(r.tmdbId), true)))
      .slice(0, 14);
  }, [rows]);

  const search = useQuery({
    queryKey: ["cycle-show-search", dq],
    queryFn: () => tmdb<Paged<TmdbItem>>("/search/tv", { query: dq }),
    enabled: dq.length > 1,
    staleTime: 5 * 60_000,
  });

  const details = useQuery({
    queryKey: ["cycle-show", chosen?.id],
    queryFn: () => fetchCycleShow(chosen!.id),
    enabled: !!chosen,
    staleTime: 10 * 60_000,
  });

  const watchedBySeason = useMemo(() => {
    const m = new Map<number, Set<number>>();
    if (!chosen) return m;
    for (const r of rows) {
      if (r.listName !== WATCHED || r.mediaType !== "episode" || r.tmdbShowId !== chosen.id) continue;
      const s = m.get(r.seasonNumber ?? 0) ?? new Set<number>();
      s.add(r.episodeNumber ?? r.tmdbId);
      m.set(r.seasonNumber ?? 0, s);
    }
    return m;
  }, [rows, chosen]);

  useEffect(() => {
    if (!details.data || startSeason != null) return;
    const first = details.data.seasons.find((s) => (watchedBySeason.get(s.n)?.size ?? 0) < s.episodes);
    setStartSeason(first?.n ?? details.data.seasons[0]?.n ?? 1);
  }, [details.data, watchedBySeason, startSeason]);

  const confirm = async () => {
    if (!chosen || startSeason == null) return;
    try {
      const show = await setShow.mutateAsync({ tmdbId: chosen.id, startSeason, settings, cycle });
      haptics.success();
      toast.success(`Locked in “${show.title}” from season ${startSeason}`);
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't set the show");
    }
  };

  const results = (search.data?.results ?? []).slice(0, 12);

  return (
    <ActionSheet open={open} onOpenChange={onOpenChange}>
      <View style={styles.sheetBody}>
        <ThemedText style={styles.sheetTitle}>{chosen ? "Where do you start?" : "Pick the cycle's TV show"}</ThemedText>
        <ThemedText variant="muted" style={{ fontSize: 13, marginBottom: spacing[3] }}>
          {chosen
            ? "One season per cycle until the show is finished."
            : "It stays the same every cycle until all seasons are watched."}
        </ThemedText>

        {!chosen ? (
          <>
            <View style={styles.searchRow}>
              <Search size={16} color={colors.mutedForeground} />
              <Input
                value={q}
                onChangeText={setQ}
                placeholder="Search TV shows…"
                style={{ flex: 1, borderWidth: 0, backgroundColor: "transparent" }}
              />
              {search.isFetching ? <ActivityIndicator size="small" color={colors.mutedForeground} /> : null}
            </View>

            {dq.length <= 1 && suggestions.length ? (
              <>
                <ThemedText variant="label" style={styles.groupLabel}>
                  FROM YOUR LISTS
                </ThemedText>
                <View style={styles.wrap}>
                  {suggestions.map((s) => (
                    <Chip key={s.tmdbId} label={s.title ?? ""} onPress={() => setChosen({ id: s.tmdbId, name: s.title ?? "" })} />
                  ))}
                </View>
              </>
            ) : null}

            <View style={[styles.wrap, { marginTop: spacing[3] }]}>
              {results.map((r) => (
                <Pressable key={r.id} onPress={() => setChosen({ id: r.id, name: r.name ?? "" })} style={{ width: "31%" }}>
                  <View style={styles.resultPoster}>
                    {IMG(r.poster_path, "w185") ? (
                      <Image source={{ uri: IMG(r.poster_path, "w185")! }} style={StyleSheet.absoluteFill} contentFit="cover" />
                    ) : (
                      <Tv size={22} color={colors.mutedForeground} />
                    )}
                  </View>
                  <ThemedText numberOfLines={1} style={{ fontSize: 12, marginTop: 4, fontFamily: fonts.sansMedium }}>
                    {r.name}
                  </ThemedText>
                  <ThemedText variant="muted" style={{ fontSize: 11 }}>
                    {yearOf(r) ?? "—"}
                  </ThemedText>
                </Pressable>
              ))}
            </View>
          </>
        ) : (
          <>
            <Pressable
              onPress={() => {
                setChosen(null);
                setStartSeason(null);
              }}
              style={{ flexDirection: "row", alignItems: "center", gap: 4, marginBottom: spacing[3] }}
            >
              <ArrowLeft size={14} color={colors.mutedForeground} />
              <ThemedText variant="muted" style={{ fontSize: 12 }}>
                Back to search
              </ThemedText>
            </Pressable>
            {details.isLoading ? (
              <ActivityIndicator color={colors.mutedForeground} style={{ marginVertical: spacing[8] }} />
            ) : details.data ? (
              <>
                <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[3] }}>
                  {IMG(details.data.poster, "w185") ? (
                    <Image source={{ uri: IMG(details.data.poster, "w185")! }} style={styles.detailPoster} contentFit="cover" />
                  ) : null}
                  <View style={{ flex: 1 }}>
                    <ThemedText style={{ fontFamily: fonts.sansBold, fontSize: 22 }}>{details.data.title}</ThemedText>
                    <ThemedText variant="muted" style={{ fontSize: 13 }}>
                      {details.data.seasons.length} seasons · {details.data.seasons.reduce((a, s) => a + s.episodes, 0)} episodes
                    </ThemedText>
                  </View>
                </View>
                <View style={[styles.wrap, { marginTop: spacing[4] }]}>
                  {details.data.seasons.map((s) => {
                    const w = Math.min(watchedBySeason.get(s.n)?.size ?? 0, s.episodes);
                    const active = startSeason === s.n;
                    return (
                      <Pressable
                        key={s.n}
                        onPress={() => {
                          haptics.select();
                          setStartSeason(s.n);
                        }}
                        style={[styles.seasonPick, active && { borderColor: colors.primary, backgroundColor: colors.primarySoft }]}
                      >
                        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                          <ThemedText numberOfLines={1} style={{ fontSize: 13, fontFamily: fonts.sansMedium, flexShrink: 1 }}>
                            {s.name}
                          </ThemedText>
                          {active ? <Check size={14} color={colors.primary} /> : null}
                        </View>
                        <ThemedText variant="muted" style={{ fontSize: 11 }}>
                          {w}/{s.episodes} watched
                        </ThemedText>
                        <View style={styles.seasonTrack}>
                          <View
                            style={{
                              height: "100%",
                              width: `${(w / s.episodes) * 100}%`,
                              backgroundColor: w >= s.episodes ? colors.chart4 : colors.primary,
                            }}
                          />
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
                <Button
                  rounded
                  style={{ marginTop: spacing[4] }}
                  loading={setShow.isPending}
                  disabled={startSeason == null}
                  onPress={confirm}
                >
                  {`Start from season ${startSeason ?? "—"}`}
                </Button>
              </>
            ) : (
              <ThemedText style={{ color: colors.destructive }}>Couldn't load that show.</ThemedText>
            )}
          </>
        )}
      </View>
    </ActionSheet>
  );
}

// ---------- editor ----------

const KINDS: { value: StepKind; label: string }[] = [
  { value: "movies", label: "Movies" },
  { value: "show", label: "TV season" },
  { value: "standups", label: "Stand-up" },
];

export function CycleEditorSheet({
  open,
  onOpenChange,
  settings,
  cycle,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: CycleSettings;
  cycle: Cycle | null;
}) {
  const [steps, setSteps] = useState<CycleStep[]>(settings.steps);
  const { lists } = useTracker();
  const { saveSettings, regenerate } = useCycleActions();
  const busy = saveSettings.isPending || regenerate.isPending;

  useEffect(() => {
    if (open) setSteps(settings.steps);
  }, [open, settings.steps]);

  const sources = useMemo(() => {
    const names = [WATCHLIST, ...lists.map((l) => l.name)];
    for (const s of steps) if (s.source && !names.includes(s.source)) names.push(s.source);
    return names;
  }, [lists, steps]);

  const showTaken = steps.some((s) => s.kind === "show");
  const valid = steps.length > 0 && steps.every((s) => s.kind === "show" || s.source);
  const update = (s: CycleStep) => setSteps((prev) => prev.map((p) => (p.id === s.id ? s : p)));
  const move = (i: number, d: -1 | 1) => {
    haptics.select();
    setSteps((prev) => {
      const next = [...prev];
      const j = i + d;
      if (j < 0 || j >= next.length) return prev;
      [next[i], next[j]] = [next[j] as CycleStep, next[i] as CycleStep];
      return next;
    });
  };

  const save = async (rebuild: boolean) => {
    const next = { ...settings, steps };
    try {
      await saveSettings.mutateAsync(next);
      if (rebuild && cycle) await regenerate.mutateAsync({ cycle, settings: next });
      haptics.success();
      toast.success(rebuild ? "Cycle saved and re-rolled" : "Saved — applies from the next cycle");
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save");
    }
  };

  return (
    <ActionSheet open={open} onOpenChange={onOpenChange}>
      <View style={styles.sheetBody}>
        <ThemedText style={styles.sheetTitle}>Edit cycle</ThemedText>
        <ThemedText variant="muted" style={{ fontSize: 13, marginBottom: spacing[3] }}>
          Movies and stand-ups are random unwatched picks from the list you choose.
        </ThemedText>

        <View style={{ gap: spacing[3] }}>
          {steps.map((step, i) => (
            <View key={step.id} style={styles.stepCard}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[2] }}>
                <ThemedText style={{ fontFamily: fonts.sansBold, fontSize: 22, color: colors.mutedForeground, width: 26 }}>
                  {i + 1}
                </ThemedText>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} style={{ flex: 1 }}>
                  {KINDS.map((k) => (
                    <Chip
                      key={k.value}
                      label={k.label}
                      active={step.kind === k.value}
                      disabled={k.value === "show" && showTaken && step.kind !== "show"}
                      onPress={() =>
                        update({
                          ...step,
                          kind: k.value,
                          source: k.value === "show" ? "" : step.source || WATCHLIST,
                          count: k.value === "show" ? 1 : step.count,
                        })
                      }
                    />
                  ))}
                </ScrollView>
              </View>

              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing[3] }}>
                <View style={styles.stepper}>
                  <Pressable hitSlop={6} style={styles.stepperBtn} onPress={() => update({ ...step, count: Math.max(1, step.count - 1) })}>
                    <Minus size={14} color={colors.foreground} />
                  </Pressable>
                  <ThemedText style={{ width: 34, textAlign: "center", fontFamily: fonts.sansBold }}>{step.count}</ThemedText>
                  <Pressable hitSlop={6} style={styles.stepperBtn} onPress={() => update({ ...step, count: Math.min(50, step.count + 1) })}>
                    <Plus size={14} color={colors.foreground} />
                  </Pressable>
                  <ThemedText variant="muted" style={{ fontSize: 12, marginLeft: 6 }}>
                    {step.count === 1 ? STEP_META[step.kind].noun : STEP_META[step.kind].plural}
                  </ThemedText>
                </View>
                <View style={{ flexDirection: "row", gap: 6 }}>
                  <Pressable hitSlop={6} style={styles.iconBtn} onPress={() => move(i, -1)} disabled={i === 0}>
                    <ArrowUp size={15} color={i === 0 ? colors.surface2 : colors.foreground} />
                  </Pressable>
                  <Pressable hitSlop={6} style={styles.iconBtn} onPress={() => move(i, 1)} disabled={i === steps.length - 1}>
                    <ArrowDown size={15} color={i === steps.length - 1 ? colors.surface2 : colors.foreground} />
                  </Pressable>
                  <Pressable hitSlop={6} style={styles.iconBtn} onPress={() => setSteps((p) => p.filter((x) => x.id !== step.id))}>
                    <Trash2 size={15} color={colors.destructive} />
                  </Pressable>
                </View>
              </View>

              {step.kind !== "show" ? (
                <>
                  <ThemedText variant="label" style={[styles.groupLabel, { marginTop: spacing[3] }]}>
                    RANDOM FROM
                  </ThemedText>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    {sources.map((s) => (
                      <Chip key={s} label={s} active={step.source === s} onPress={() => update({ ...step, source: s })} />
                    ))}
                  </ScrollView>
                </>
              ) : null}
            </View>
          ))}
        </View>

        <Button
          variant="secondary"
          style={{ marginTop: spacing[3] }}
          onPress={() => setSteps((p) => [...p, { id: newStepId(), kind: "movies", count: 5, source: WATCHLIST }])}
        >
          + Add step
        </Button>

        <View style={{ gap: spacing[2], marginTop: spacing[5] }}>
          <Button rounded disabled={!valid || busy} loading={saveSettings.isPending && !regenerate.isPending} onPress={() => save(false)}>
            Save for next cycle
          </Button>
          {cycle ? (
            <Button rounded variant="secondary" disabled={!valid || busy} loading={regenerate.isPending} onPress={() => save(true)}>
              Save & re-roll current cycle
            </Button>
          ) : null}
        </View>
      </View>
    </ActionSheet>
  );
}

const styles = StyleSheet.create({
  sheetBody: { paddingHorizontal: spacing[5], paddingBottom: spacing[4] },
  sheetTitle: { fontFamily: fonts.sansBold, fontSize: 24, marginBottom: 2 },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
    paddingHorizontal: spacing[3],
    borderRadius: radius.full,
    backgroundColor: colors.surface,
  },
  groupLabel: { fontSize: 11, letterSpacing: 1.5, marginTop: spacing[4], marginBottom: spacing[2] },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: spacing[3],
    paddingVertical: 7,
    borderRadius: radius.full,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: "transparent",
  },
  chipActive: { backgroundColor: colors.primaryMuted, borderColor: colors.primary },
  resultPoster: {
    aspectRatio: 2 / 3,
    borderRadius: radius.lg,
    overflow: "hidden",
    backgroundColor: colors.surface2,
    alignItems: "center",
    justifyContent: "center",
  },
  detailPoster: { width: 70, height: 105, borderRadius: radius.lg },
  seasonPick: {
    width: "48%",
    padding: spacing[3],
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  seasonTrack: { marginTop: 6, height: 4, borderRadius: 2, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.1)" },
  stepCard: { padding: spacing[3], borderRadius: radius.xl, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  stepper: { flexDirection: "row", alignItems: "center" },
  stepperBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface2,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface2,
  },
});
