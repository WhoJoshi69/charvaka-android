import { useEffect } from "react";
import { useRouter } from "expo-router";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { Check, CheckCheck, Eye, Film, Mic, Plus, Shuffle, Sparkles, Trophy, Tv } from "lucide-react-native";

import { Button } from "@/components/ui/button";
import { PressableScale } from "@/components/ui/pressable-scale";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { useGrid } from "@/hooks/use-layout";
import { haptics } from "@/lib/haptics";
import { IMG } from "@/lib/tmdb";
import { toast } from "@/lib/toast";
import { WATCHED, useTrackerActions, type TrackerRow } from "@/lib/tracker";
import {
  STEP_META,
  useCycleActions,
  type Cycle,
  type CycleItem,
  type CycleSettings,
  type CycleStep,
  type ItemProgress,
  type StepKind,
} from "@/lib/cycle";

type Progress = { of: (key: string) => ItemProgress };
export type StepState = "done" | "active" | "upcoming";

const STEP_ICON: Record<StepKind, typeof Film> = { movies: Film, show: Tv, standups: Mic };
const GAP = spacing[3];
const STUB = 22;

export const toneColor = (s: StepState) =>
  s === "done" ? colors.chart4 : s === "active" ? colors.primary : "rgba(255,255,255,0.14)";

export function stepStates(steps: CycleStep[], items: CycleItem[], progress: Progress) {
  const out: Record<string, { state: StepState; done: number; total: number }> = {};
  let activeFound = false;
  for (const step of steps) {
    const own = items.filter((i) => i.stepId === step.id);
    const done = own.filter((i) => progress.of(i.key).done).length;
    const total = step.kind === "show" && own.length === 0 ? step.count : own.length;
    const finished = own.length > 0 && done >= total;
    let state: StepState;
    if (finished) state = "done";
    else if (!activeFound) {
      state = "active";
      activeFound = true;
    } else state = "upcoming";
    out[step.id] = { state, done, total };
  }
  return out;
}

function chunk<T>(arr: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

// ---------- spine ----------

function SpineGap({ state, height = 36 }: { state: StepState; height?: number }) {
  return (
    <View style={{ height, alignItems: "center" }}>
      <View style={{ width: 2, flex: 1, backgroundColor: toneColor(state), borderRadius: 1 }} />
    </View>
  );
}

// ---------- step node ----------

function usePulse(active: boolean) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = active
      ? withRepeat(withSequence(withTiming(1, { duration: 1300 }), withTiming(0, { duration: 1300 })), -1)
      : withTiming(0);
  }, [active, v]);
  return useAnimatedStyle(() => ({ opacity: 0.15 + v.value * 0.6, transform: [{ scale: 1 + v.value * 0.04 }] }));
}

function StepNode({
  step,
  index,
  state,
  done,
  total,
}: {
  step: CycleStep;
  index: number;
  state: StepState;
  done: number;
  total: number;
}) {
  const Icon = STEP_ICON[step.kind];
  const pulse = usePulse(state === "active");
  const tone = toneColor(state);
  const pct = total ? done / total : 0;
  const title =
    step.kind === "show"
      ? `${step.count} TV ${step.count === 1 ? "Season" : "Seasons"}`
      : `${step.count} ${STEP_META[step.kind].label}`;

  return (
    <Animated.View entering={FadeInDown.duration(500)} style={{ alignItems: "center" }}>
      <View>
        {state === "active" ? (
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.pulse, { borderColor: colors.primary }, pulse]}
          />
        ) : null}
        <View
          style={[
            styles.stepNode,
            state === "done" && { borderColor: "rgba(76,199,106,0.45)", backgroundColor: "rgba(76,199,106,0.10)" },
            state === "active" && { borderColor: colors.primary },
          ]}
        >
          <View
            style={[
              styles.stepIcon,
              { backgroundColor: state === "upcoming" ? colors.surface2 : tone },
            ]}
          >
            {state === "done" ? (
              <Check size={22} color={colors.background} strokeWidth={3} />
            ) : (
              <Icon size={22} color={state === "active" ? colors.primaryForeground : colors.mutedForeground} />
            )}
          </View>
          <View style={{ flexShrink: 1 }}>
            <ThemedText variant="label" style={styles.stepEyebrow} numberOfLines={1}>
              STEP {String(index + 1).padStart(2, "0")}
              {step.kind !== "show" && step.source ? ` · ${step.source.toUpperCase()}` : ""}
            </ThemedText>
            <ThemedText style={styles.stepTitle}>{title}</ThemedText>
          </View>
          <View style={{ alignItems: "flex-end", marginLeft: spacing[2] }}>
            <ThemedText style={styles.stepCount}>
              {done}
              <ThemedText style={{ color: colors.mutedForeground, fontSize: 14 }}>/{total}</ThemedText>
            </ThemedText>
            <View style={styles.miniTrack}>
              <View
                style={{
                  width: `${pct * 100}%`,
                  height: "100%",
                  backgroundColor: state === "done" ? colors.chart4 : colors.primary,
                }}
              />
            </View>
          </View>
        </View>
      </View>
    </Animated.View>
  );
}

// ---------- poster card ----------

function watchedRow(item: CycleItem): TrackerRow {
  return {
    addedAt: new Date().toISOString(),
    mediaType: item.mediaType,
    listName: WATCHED,
    title: item.title,
    tmdbId: item.tmdbId,
    tmdbShowId: item.mediaType === "show" ? item.tmdbId : null,
    seasonNumber: null,
    episodeNumber: null,
    imdbId: null,
    year: item.year,
    releaseDate: null,
    userRating: null,
    tmdbRating: null,
    url: `https://www.themoviedb.org/${item.mediaType === "movie" ? "movie" : "tv"}/${item.tmdbId}`,
  };
}

function PosterCard({
  item,
  cycle,
  progress,
  upNext,
  state,
  number,
  index,
  width,
}: {
  item: CycleItem;
  cycle: Cycle;
  progress: ItemProgress;
  upNext: boolean;
  state: StepState;
  number: number;
  index: number;
  width: number;
}) {
  const router = useRouter();
  const { add, remove } = useTrackerActions();
  const { reroll } = useCycleActions();
  const done = progress.done;
  const poster = IMG(item.poster, "w342");

  const toggle = async () => {
    haptics.tap();
    try {
      if (done) {
        await remove.mutateAsync({ listName: WATCHED, tmdbId: item.tmdbId, mediaType: item.mediaType });
        toast.success(`“${item.title}” back on the plan`);
      } else {
        await add.mutateAsync(watchedRow(item));
        haptics.success();
        toast.success(`Watched “${item.title}”`);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    }
  };

  const swap = async () => {
    haptics.tap();
    try {
      const pick = await reroll.mutateAsync({ cycle, item });
      toast.success(`Swapped in “${pick.title}”`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't swap");
    }
  };

  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 6) * 70).duration(500)} style={{ width }}>
      {/* stub from the bus */}
      <View style={[styles.stub, { backgroundColor: toneColor(state) }]} />
      <View style={[styles.junction, { backgroundColor: state === "upcoming" ? colors.surface2 : toneColor(state) }]} />

      <PressableScale
        scaleTo={0.97}
        onPress={() => router.push(item.mediaType === "movie" ? `/movie/${item.tmdbId}` : `/tv/${item.tmdbId}`)}
        onLongPress={toggle}
        style={[
          styles.poster,
          { width, height: width * 1.5 },
          upNext && !done && styles.posterUpNext,
          done && { borderColor: "rgba(255,255,255,0.04)" },
        ]}
      >
        {poster ? (
          <Image
            source={{ uri: poster }}
            style={[StyleSheet.absoluteFill, done && { opacity: 0.28 }]}
            contentFit="cover"
            transition={300}
          />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.center]}>
            {item.kind === "standup" ? (
              <Mic size={30} color={colors.mutedForeground} />
            ) : (
              <Film size={30} color={colors.mutedForeground} />
            )}
          </View>
        )}
        <LinearGradient
          colors={["transparent", "rgba(0,0,0,0.65)", "rgba(0,0,0,0.95)"]}
          style={styles.posterFade}
          pointerEvents="none"
        />

        <View style={styles.numberBadge} pointerEvents="none">
          <ThemedText style={styles.numberText}>{String(number).padStart(2, "0")}</ThemedText>
        </View>

        {upNext && !done ? (
          <View style={styles.upNext} pointerEvents="none">
            <View style={styles.upNextDot} />
            <ThemedText style={styles.upNextText}>UP NEXT</ThemedText>
          </View>
        ) : null}

        {done ? (
          <Animated.View entering={ZoomIn.springify().damping(14)} style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
            <View style={styles.stamp}>
              <Check size={26} color={colors.background} strokeWidth={3} />
            </View>
            <ThemedText style={styles.stampText}>WATCHED</ThemedText>
          </Animated.View>
        ) : null}

        <View style={styles.actions}>
          <Pressable
            hitSlop={6}
            onPress={toggle}
            disabled={add.isPending || remove.isPending}
            style={[styles.actionBtn, done && { backgroundColor: "rgba(76,199,106,0.35)", borderColor: colors.chart4 }]}
          >
            {add.isPending || remove.isPending ? (
              <ActivityIndicator size="small" color={colors.foreground} />
            ) : done ? (
              <Check size={16} color={colors.chart4} strokeWidth={3} />
            ) : (
              <Eye size={16} color={colors.foreground} />
            )}
          </Pressable>
          {!done ? (
            <Pressable hitSlop={6} onPress={swap} disabled={reroll.isPending} style={styles.actionBtn}>
              {reroll.isPending ? (
                <ActivityIndicator size="small" color={colors.foreground} />
              ) : (
                <Shuffle size={16} color={colors.foreground} />
              )}
            </Pressable>
          ) : null}
        </View>

        <View style={styles.posterText} pointerEvents="none">
          <ThemedText
            numberOfLines={2}
            style={[styles.posterTitle, done && { color: "rgba(255,255,255,0.45)", textDecorationLine: "line-through" }]}
          >
            {item.title}
          </ThemedText>
          <ThemedText style={styles.posterMeta}>
            {item.year ?? "—"} · {item.kind === "standup" ? "Stand-up" : "Movie"}
          </ThemedText>
        </View>
      </PressableScale>
    </Animated.View>
  );
}

function PosterTree({
  items,
  cycle,
  progress,
  state,
  firstOpen,
}: {
  items: CycleItem[];
  cycle: Cycle;
  progress: Progress;
  state: StepState;
  firstOpen: string | undefined;
}) {
  const { columns, itemWidth } = useGrid({ minItemWidth: 150, minColumns: 2, maxColumns: 5, gap: GAP });
  const rows = chunk(items, columns);

  return (
    <View>
      {rows.map((row, ri) => {
        const last = ri === rows.length - 1;
        const rowWidth = row.length * itemWidth + (row.length - 1) * GAP;
        return (
          <View key={row[0]?.key ?? ri} style={{ alignItems: "center", paddingTop: STUB, paddingBottom: last ? 0 : spacing[4] }}>
            {/* spine behind the row */}
            <View
              style={{
                position: "absolute",
                top: 0,
                bottom: last ? undefined : 0,
                height: last ? STUB : undefined,
                width: 2,
                backgroundColor: toneColor(state),
              }}
            />
            <View style={{ width: rowWidth, flexDirection: "row", gap: GAP }}>
              {row.length > 1 ? (
                <Animated.View
                  entering={FadeIn.duration(600)}
                  style={{
                    position: "absolute",
                    top: -STUB,
                    left: itemWidth / 2,
                    right: itemWidth / 2,
                    height: 2,
                    backgroundColor: toneColor(state),
                  }}
                />
              ) : null}
              {row.map((item, k) => (
                <PosterCard
                  key={item.key}
                  item={item}
                  cycle={cycle}
                  progress={progress.of(item.key)}
                  upNext={state === "active" && firstOpen === item.key}
                  state={state}
                  number={ri * columns + k + 1}
                  index={k}
                  width={itemWidth}
                />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

// ---------- season card ----------

function SeasonCard({
  item,
  progress,
  settings,
  state,
}: {
  item: CycleItem;
  progress: ItemProgress;
  settings: CycleSettings;
  state: StepState;
}) {
  const router = useRouter();
  const { markSeasonWatched } = useCycleActions();
  const pct = progress.total ? progress.watched / progress.total : 0;
  const seasons = settings.show?.tmdbId === item.tmdbId ? settings.show.seasons : [];
  const total = item.totalSeasons ?? seasons.length;
  const bar = useSharedValue(0);
  useEffect(() => {
    bar.value = withTiming(pct, { duration: 1000, easing: Easing.bezier(0.22, 1, 0.36, 1) });
  }, [pct, bar]);
  const barStyle = useAnimatedStyle(() => ({ width: `${bar.value * 100}%` }));
  const backdrop = IMG(item.backdrop, "w780");
  const poster = IMG(item.poster, "w342");

  const markAll = async () => {
    haptics.tap();
    try {
      await markSeasonWatched.mutateAsync(item);
      haptics.success();
      toast.success(`Season ${item.seasonNumber} marked watched`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    }
  };

  return (
    <Animated.View
      entering={FadeInDown.duration(600)}
      style={[
        styles.season,
        progress.done
          ? { borderColor: "rgba(76,199,106,0.35)" }
          : state === "active"
            ? { borderColor: colors.primary }
            : null,
      ]}
    >
      {backdrop ? (
        <Image source={{ uri: backdrop }} style={[StyleSheet.absoluteFill, { opacity: 0.35 }]} contentFit="cover" />
      ) : null}
      <LinearGradient
        colors={["rgba(21,25,31,0.75)", "rgba(21,25,31,0.97)"]}
        style={StyleSheet.absoluteFill}
      />
      <View style={{ flexDirection: "row", gap: spacing[4], padding: spacing[4] }}>
        <PressableScale onPress={() => router.push(`/tv/${item.tmdbId}`)} style={styles.seasonPoster}>
          {poster ? (
            <Image
              source={{ uri: poster }}
              style={[StyleSheet.absoluteFill, progress.done && { opacity: 0.4 }]}
              contentFit="cover"
            />
          ) : null}
        </PressableScale>
        <View style={{ flex: 1, minWidth: 0 }}>
          <ThemedText variant="eyebrow" style={{ letterSpacing: 2 }}>
            SEASON {item.seasonNumber}
            {total ? ` OF ${total}` : ""}
          </ThemedText>
          <ThemedText style={styles.seasonTitle} numberOfLines={2}>
            {item.title}
          </ThemedText>
          {seasons.length > 1 ? (
            <View style={styles.dots}>
              {seasons.map((s) => (
                <View
                  key={s.n}
                  style={[
                    styles.dot,
                    {
                      backgroundColor:
                        s.n < (item.seasonNumber ?? 0)
                          ? "rgba(76,199,106,0.7)"
                          : s.n === item.seasonNumber
                            ? progress.done
                              ? colors.chart4
                              : colors.primary
                            : "rgba(255,255,255,0.15)",
                    },
                  ]}
                />
              ))}
            </View>
          ) : null}
          <View style={{ marginTop: spacing[3] }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
              <ThemedText variant="muted" style={{ fontSize: 12 }}>
                <ThemedText style={{ fontFamily: fonts.sansBold, fontSize: 18 }}>{progress.watched}</ThemedText> /{" "}
                {progress.total} episodes
              </ThemedText>
              <ThemedText variant="muted" style={{ fontSize: 12 }}>
                {Math.round(pct * 100)}%
              </ThemedText>
            </View>
            <View style={styles.track}>
              <Animated.View
                style={[styles.fill, { backgroundColor: progress.done ? colors.chart4 : colors.primary }, barStyle]}
              />
            </View>
          </View>
        </View>
      </View>
      <View style={styles.seasonActions}>
        <Button
          rounded
          size="sm"
          style={{ flex: 1 }}
          onPress={() => router.push(`/tv/${item.tmdbId}/season/${item.seasonNumber}`)}
        >
          <Tv size={15} color={colors.primaryForeground} />
          <ThemedText style={styles.btnTextDark}>Open season</ThemedText>
        </Button>
        {progress.done ? (
          <View style={styles.completeChip}>
            <Check size={14} color={colors.chart4} strokeWidth={3} />
            <ThemedText style={{ color: colors.chart4, fontSize: 13, fontFamily: fonts.sansMedium }}>Complete</ThemedText>
          </View>
        ) : (
          <Button rounded size="sm" variant="secondary" style={{ flex: 1 }} loading={markSeasonWatched.isPending} onPress={markAll}>
            <CheckCheck size={15} color={colors.foreground} />
            <ThemedText style={styles.btnText}>Mark watched</ThemedText>
          </Button>
        )}
      </View>
    </Animated.View>
  );
}

function PickShowCard({ onPick }: { onPick: () => void }) {
  return (
    <Animated.View entering={FadeInDown.duration(500)}>
      <PressableScale onPress={onPick} style={styles.pickShow}>
        <View style={styles.pickIcon}>
          <Plus size={26} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <ThemedText style={{ fontFamily: fonts.sansBold, fontSize: 18 }}>Pick a TV show</ThemedText>
          <ThemedText variant="muted" style={{ fontSize: 13 }}>
            It stays locked in, one season per cycle, until every season is done.
          </ThemedText>
        </View>
      </PressableScale>
    </Animated.View>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.note}>
      <ThemedText variant="muted" style={{ textAlign: "center", fontSize: 13 }}>
        {children}
      </ThemedText>
    </View>
  );
}

// ---------- graph ----------

export function CycleGraph({
  cycle,
  settings,
  progress,
  complete,
  onPickShow,
  onNextCycle,
  advancing,
}: {
  cycle: Cycle;
  settings: CycleSettings;
  progress: Progress;
  complete: boolean;
  onPickShow: () => void;
  onNextCycle: () => void;
  advancing: boolean;
}) {
  const states = stepStates(cycle.steps, cycle.items, progress);
  const trophy = useSharedValue(0);
  useEffect(() => {
    trophy.value = complete
      ? withRepeat(withSequence(withTiming(1, { duration: 500 }), withTiming(0, { duration: 500 }), withTiming(0, { duration: 1800 })), -1)
      : withTiming(0);
  }, [complete, trophy]);
  const trophyStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + trophy.value * 0.15 }, { rotate: `${trophy.value * -10}deg` }],
  }));

  return (
    <View style={{ paddingHorizontal: spacing[4] }}>
      <View style={{ alignItems: "center" }}>
        <View style={styles.startCap}>
          <Sparkles size={13} color={colors.primary} />
          <ThemedText variant="muted" style={{ fontSize: 12 }}>
            Cycle #{cycle.number} begins
          </ThemedText>
        </View>
      </View>

      {cycle.steps.map((step, si) => {
        const meta = states[step.id] ?? { state: "upcoming" as StepState, done: 0, total: 0 };
        const own = cycle.items.filter((i) => i.stepId === step.id);
        const firstOpen = own.find((i) => !progress.of(i.key).done)?.key;
        return (
          <View key={step.id}>
            <SpineGap state={meta.state} height={40} />
            <StepNode step={step} index={si} state={meta.state} done={meta.done} total={meta.total} />
            {step.kind === "show" ? (
              <>
                <SpineGap state={meta.state} height={22} />
                {own.length === 0 ? (
                  settings.show ? (
                    <Note>No seasons left for this cycle. Pick a new show to keep going.</Note>
                  ) : (
                    <PickShowCard onPick={onPickShow} />
                  )
                ) : (
                  own.map((item, k) => (
                    <View key={item.key}>
                      {k > 0 ? <SpineGap state={meta.state} height={16} /> : null}
                      <SeasonCard item={item} progress={progress.of(item.key)} settings={settings} state={meta.state} />
                    </View>
                  ))
                )}
              </>
            ) : own.length === 0 ? (
              <>
                <SpineGap state={meta.state} height={22} />
                <Note>Nothing unwatched left in “{step.source}”. Pick another list in Edit cycle.</Note>
              </>
            ) : (
              <>
                <SpineGap state={meta.state} height={12} />
                <PosterTree items={own} cycle={cycle} progress={progress} state={meta.state} firstOpen={firstOpen} />
              </>
            )}
          </View>
        );
      })}

      <SpineGap state={complete ? "done" : "upcoming"} height={48} />
      <Animated.View
        entering={FadeInDown.duration(500)}
        style={[styles.finish, complete && { borderColor: "rgba(76,199,106,0.5)", backgroundColor: "rgba(76,199,106,0.10)" }]}
      >
        <Animated.View
          style={[styles.trophy, { backgroundColor: complete ? colors.chart4 : colors.surface2 }, trophyStyle]}
        >
          <Trophy size={26} color={complete ? colors.background : colors.mutedForeground} />
        </Animated.View>
        <ThemedText style={{ fontFamily: fonts.sansBold, fontSize: 22 }}>
          {complete ? "Cycle complete" : "Finish line"}
        </ThemedText>
        <ThemedText variant="muted" style={{ textAlign: "center", fontSize: 13 }}>
          {complete ? "Everything watched. Roll the next cycle." : "Watch everything above to unlock the next cycle."}
        </ThemedText>
        <Button rounded disabled={!complete} loading={advancing} onPress={onNextCycle} style={{ marginTop: spacing[2] }}>
          <Sparkles size={16} color={colors.primaryForeground} />
          <ThemedText style={styles.btnTextDark}>Start cycle #{cycle.number + 1}</ThemedText>
        </Button>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  startCap: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[1.5],
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[1.5],
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pulse: { borderWidth: 2, borderRadius: radius["2xl"] + 4, margin: -5 },
  stepNode: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    maxWidth: 420,
  },
  stepIcon: { width: 44, height: 44, borderRadius: radius.xl, alignItems: "center", justifyContent: "center" },
  stepEyebrow: { fontSize: 10, letterSpacing: 2 },
  stepTitle: { fontFamily: fonts.sansBold, fontSize: 20 },
  stepCount: { fontFamily: fonts.sansBold, fontSize: 24 },
  miniTrack: {
    marginTop: 4,
    width: 54,
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  stub: { position: "absolute", top: -STUB, left: "50%", marginLeft: -1, width: 2, height: STUB },
  junction: {
    position: "absolute",
    top: -STUB - 4,
    left: "50%",
    marginLeft: -5,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: colors.background,
    zIndex: 2,
  },
  poster: {
    borderRadius: radius.xl,
    overflow: "hidden",
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  posterUpNext: {
    borderColor: colors.primary,
    borderWidth: 2,
    shadowColor: colors.primary,
    shadowOpacity: 0.5,
    shadowRadius: 14,
    elevation: 10,
  },
  posterFade: { position: "absolute", left: 0, right: 0, bottom: 0, height: "60%" },
  numberBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    minWidth: 28,
    height: 28,
    paddingHorizontal: 6,
    borderRadius: 14,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  numberText: { fontFamily: fonts.sansBold, fontSize: 13 },
  upNext: {
    position: "absolute",
    top: 8,
    right: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  upNextDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primaryForeground },
  upNextText: { fontFamily: fonts.sansBold, fontSize: 9, letterSpacing: 1.5, color: colors.primaryForeground },
  stamp: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.chart4,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "-8deg" }],
  },
  stampText: { marginTop: 6, fontFamily: fonts.sansBold, fontSize: 13, letterSpacing: 3, color: colors.chart4 },
  actions: { position: "absolute", right: 8, bottom: 62, gap: 6 },
  actionBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.6)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
  },
  posterText: { position: "absolute", left: 0, right: 0, bottom: 0, padding: spacing[2.5] },
  posterTitle: { fontFamily: fonts.sansBold, fontSize: 14, lineHeight: 18 },
  posterMeta: { marginTop: 2, fontSize: 11, color: "rgba(255,255,255,0.6)", fontFamily: fonts.sans },
  season: {
    borderRadius: radius["2xl"],
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignSelf: "center",
    width: "100%",
    maxWidth: 640,
  },
  seasonPoster: {
    width: 110,
    height: 165,
    borderRadius: radius.xl,
    overflow: "hidden",
    backgroundColor: colors.surface2,
  },
  seasonTitle: { fontFamily: fonts.sansBold, fontSize: 24, lineHeight: 28, marginTop: 2 },
  dots: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: spacing[2] },
  dot: { width: 16, height: 5, borderRadius: 3 },
  track: {
    marginTop: 6,
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  fill: { height: "100%", borderRadius: 4 },
  seasonActions: { flexDirection: "row", gap: spacing[2], paddingHorizontal: spacing[4], paddingBottom: spacing[4] },
  completeChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: radius.full,
    backgroundColor: "rgba(76,199,106,0.15)",
  },
  btnText: { fontFamily: fonts.sansSemibold, fontSize: 13, color: colors.foreground },
  btnTextDark: { fontFamily: fonts.sansSemibold, fontSize: 13, color: colors.primaryForeground },
  pickShow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    padding: spacing[5],
    borderRadius: radius["2xl"],
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "rgba(251,138,44,0.5)",
    backgroundColor: "rgba(251,138,44,0.06)",
  },
  pickIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.xl,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primarySoft,
  },
  note: {
    alignSelf: "center",
    maxWidth: 420,
    padding: spacing[3],
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  finish: {
    alignSelf: "center",
    alignItems: "center",
    gap: spacing[1.5],
    paddingHorizontal: spacing[6],
    paddingVertical: spacing[5],
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    maxWidth: 420,
    width: "100%",
  },
  trophy: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", marginBottom: spacing[1] },
});
