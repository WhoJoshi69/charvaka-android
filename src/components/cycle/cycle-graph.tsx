import { useEffect, type ReactNode } from "react";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { Check, CheckCheck, Film, Flag, Mic, Plus, Shuffle, Sparkles, Tv } from "lucide-react-native";

import { MediaCard, MediaCardSkeleton } from "@/components/media-card";
import { Button } from "@/components/ui/button";
import { PressableScale } from "@/components/ui/pressable-scale";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, easeRise, fonts, radius, spacing } from "@/constants/theme";
import { POSTER_MIN_WIDTH, useGrid, useLayout } from "@/hooks/use-layout";
import { useRiseIn } from "@/hooks/use-rise-in";
import { haptics } from "@/lib/haptics";
import { IMG, getCardItem, type TmdbItem } from "@/lib/tmdb";
import { toast } from "@/lib/toast";
import {
  STEP_META,
  useCycleActions,
  type Cycle,
  type CycleItem,
  type CycleSettings,
  type CycleStep,
  type ItemProgress,
  type StepKind,
  type StepProgress,
} from "@/lib/cycle";

const STEP_ICON: Record<StepKind, typeof Film> = { movies: Film, show: Tv, standups: Mic };
/** Rail node + gap to the content, on tablets and in landscape. */
const RAIL = 64;
const NODE = 44;

const stepTitle = (step: CycleStep) => {
  const unit = step.kind === "show" ? "TV season" : STEP_META[step.kind].noun;
  return `${step.count} ${unit}${step.count === 1 ? "" : "s"}`;
};

/** Progress bar that eases to its new value, along either axis. */
function Fill({ value, done, vertical = false }: { value: number; done: boolean; vertical?: boolean }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withTiming(value, { duration: 700, easing: Easing.bezier(...easeRise) });
  }, [value, v]);
  const style = useAnimatedStyle(() =>
    vertical ? { height: `${v.value * 100}%`, width: "100%" } : { width: `${v.value * 100}%`, height: "100%" },
  );
  return (
    <Animated.View style={[{ borderRadius: radius.full, backgroundColor: done ? colors.chart4 : colors.primary }, style]} />
  );
}

// ---------- overview ----------

/** One bar per step; tapping one scrolls to its stretch of the road. */
export function CycleOverview({
  steps,
  states,
  showTitle,
  onSelect,
}: {
  steps: CycleStep[];
  states: Record<string, StepProgress>;
  showTitle: string | null;
  onSelect: (stepId: string) => void;
}) {
  const riseStyle = useRiseIn(1);
  return (
    <Animated.View style={[styles.overview, riseStyle]}>
      {steps.map((step) => {
        const st = states[step.id];
        const label = step.kind === "show" && showTitle ? showTitle : STEP_META[step.kind].label;
        return (
          <Pressable
            key={step.id}
            style={{ flex: 1, minWidth: 0 }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Go to ${label}`}
            onPress={() => {
              haptics.select();
              onSelect(step.id);
            }}
          >
            <View style={styles.track}>
              <Fill value={st?.fraction ?? 0} done={st?.state === "done"} />
            </View>
            <View style={styles.overviewLabel}>
              <ThemedText
                numberOfLines={1}
                style={[
                  styles.overviewText,
                  { flexShrink: 1, color: st?.state === "active" ? colors.foreground : colors.mutedForeground },
                ]}
              >
                {label}
              </ThemedText>
              <ThemedText variant="muted" style={{ fontSize: 12 }}>
                {st?.done ?? 0}/{st?.total ?? step.count}
              </ThemedText>
            </View>
          </Pressable>
        );
      })}
    </Animated.View>
  );
}

// ---------- the road ----------

function StepIcon({ icon: Icon, state }: { icon: typeof Film; state: StepProgress["state"] }) {
  return (
    <View
      style={[
        styles.node,
        state === "done" && { backgroundColor: colors.chart4 },
        state === "active" && { backgroundColor: colors.primary },
      ]}
    >
      {state === "done" ? (
        <Check size={20} color={colors.background} strokeWidth={3} />
      ) : (
        <Icon size={20} color={state === "active" ? colors.primaryForeground : colors.mutedForeground} />
      )}
    </View>
  );
}

/** A stretch of road: header plus content, with a filling rail beside it on wide screens. */
function Stretch({
  icon,
  state,
  fraction,
  eyebrow,
  title,
  aside,
  last = false,
  onY,
  children,
}: {
  icon: typeof Film;
  state: StepProgress["state"];
  fraction: number;
  eyebrow?: string;
  title: string;
  aside?: string;
  last?: boolean;
  onY?: (y: number) => void;
  children?: ReactNode;
}) {
  const { wide } = useLayout();
  const riseStyle = useRiseIn(3);
  return (
    <View
      onLayout={(e) => onY?.(e.nativeEvent.layout.y)}
      style={[{ paddingBottom: last ? 0 : spacing[10] }, wide && { paddingLeft: RAIL }]}
    >
      {wide && !last ? (
        <View style={styles.rail}>
          <Fill vertical value={fraction} done={state === "done"} />
        </View>
      ) : null}
      <Animated.View style={[styles.stepHeader, riseStyle]}>
        <View style={wide && styles.railNode}>
          <StepIcon icon={icon} state={state} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          {eyebrow ? (
            <ThemedText variant="muted" style={{ fontSize: 13 }} numberOfLines={1}>
              {eyebrow}
            </ThemedText>
          ) : null}
          <ThemedText style={styles.stepTitle}>{title}</ThemedText>
        </View>
        {aside ? (
          <ThemedText variant="muted" style={{ alignSelf: "flex-end" }}>
            {aside}
          </ThemedText>
        ) : null}
      </Animated.View>
      {children}
    </View>
  );
}

function Stop({
  item,
  cycle,
  done,
  upNext,
  number,
  width,
  lineTo,
}: {
  item: CycleItem;
  cycle: Cycle;
  done: boolean;
  upNext: boolean;
  number: number;
  width: number;
  /** How far past the card the line runs to reach the next stop; null on the final stop. */
  lineTo: number | null;
}) {
  const { reroll } = useCycleActions();
  const kind = item.mediaType === "movie" ? "movie" : "tv";
  // Same key and payload as TrackerGrid, so cards seen elsewhere come from cache.
  const { data, isLoading } = useQuery({
    queryKey: ["card", kind, item.tmdbId],
    queryFn: () => getCardItem(kind, item.tmdbId),
    staleTime: Infinity,
    retry: 1,
  });
  // Fall back to the saved snapshot if TMDB can't be reached.
  const media: TmdbItem = data ?? {
    id: item.tmdbId,
    title: item.title,
    poster_path: item.poster,
    release_date: item.year ? `${item.year}-01-01` : undefined,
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
    <View style={{ width }}>
      <View style={styles.stopRow}>
        {lineTo != null ? (
          <View
            style={[styles.stopLine, { right: -lineTo, backgroundColor: done ? colors.chart4 : colors.surface2 }]}
          />
        ) : null}
        <View
          style={[
            styles.stopDot,
            done && { backgroundColor: colors.chart4 },
            upNext && { backgroundColor: colors.primary },
          ]}
        >
          {done ? (
            <Check size={14} color={colors.background} strokeWidth={3} />
          ) : (
            <ThemedText style={[styles.stopNumber, upNext && { color: colors.primaryForeground }]}>{number}</ThemedText>
          )}
        </View>
        {upNext ? <ThemedText style={styles.upNext}>Up next</ThemedText> : null}
        {/* The up-next title is swapped from its panel at the top. */}
        {!done && !upNext ? (
          <Pressable
            hitSlop={10}
            disabled={reroll.isPending}
            onPress={swap}
            accessibilityRole="button"
            accessibilityLabel={`Swap ${item.title} for another pick`}
            style={styles.swap}
          >
            {reroll.isPending ? (
              <ActivityIndicator size="small" color={colors.mutedForeground} />
            ) : (
              <Shuffle size={15} color={colors.mutedForeground} />
            )}
          </Pressable>
        ) : null}
      </View>
      {isLoading ? (
        <MediaCardSkeleton width={width} />
      ) : (
        <View style={done && { opacity: 0.45 }}>
          <MediaCard item={media} kind={kind} width={width} index={number - 1} />
        </View>
      )}
    </View>
  );
}

function SeasonStop({
  item,
  progress,
  settings,
}: {
  item: CycleItem;
  progress: ItemProgress;
  settings: CycleSettings;
}) {
  const router = useRouter();
  const { wide } = useLayout();
  const riseStyle = useRiseIn(4);
  const { markSeasonWatched } = useCycleActions();
  const seasons = settings.show?.tmdbId === item.tmdbId ? settings.show.seasons : [];
  const total = item.totalSeasons ?? seasons.length;
  const backdrop = IMG(item.backdrop, wide ? "w1280" : "w780");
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
    <Animated.View style={[styles.season, riseStyle]}>
      {backdrop ? (
        <Image
          source={{ uri: backdrop }}
          style={[StyleSheet.absoluteFill, { opacity: progress.done ? 0.25 : 0.6 }]}
          contentFit="cover"
          transition={200}
        />
      ) : null}
      <LinearGradient
        colors={[colors.surface, "rgba(30,35,41,0.88)", "rgba(30,35,41,0.35)"]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.seasonBody}>
        <PressableScale onPress={() => router.push(`/tv/${item.tmdbId}`)} style={styles.seasonPoster}>
          {poster ? (
            <Image
              source={{ uri: poster }}
              style={[StyleSheet.absoluteFill, progress.done && { opacity: 0.45 }]}
              contentFit="cover"
              transition={200}
            />
          ) : null}
        </PressableScale>
        <View style={{ flex: 1, minWidth: 0, maxWidth: 480 }}>
          <ThemedText style={styles.seasonTitle} numberOfLines={2}>
            {item.title}
          </ThemedText>
          <ThemedText variant="muted" style={{ marginTop: 2 }}>
            Season {item.seasonNumber}
            {total ? ` of ${total}` : ""} • {progress.watched} of {progress.total} episodes
          </ThemedText>
          <View style={[styles.track, { marginTop: spacing[3] }]}>
            <Fill value={progress.total ? progress.watched / progress.total : 0} done={progress.done} />
          </View>
          {seasons.length > 1 ? (
            <View style={styles.seasonChips}>
              {seasons.map((s) => {
                const current = s.n === item.seasonNumber;
                const past = s.n < (item.seasonNumber ?? 0) || (current && progress.done);
                return (
                  <PressableScale
                    key={s.n}
                    hitSlop={4}
                    onPress={() => router.push(`/tv/${item.tmdbId}/season/${s.n}`)}
                    accessibilityLabel={`${s.name}, ${s.episodes} episodes`}
                    style={[
                      styles.seasonChip,
                      past && { backgroundColor: "rgba(76,199,106,0.18)" },
                      current && !past && { backgroundColor: colors.primary },
                    ]}
                  >
                    <ThemedText
                      style={[
                        styles.seasonChipText,
                        past && { color: colors.chart4 },
                        current && !past && { color: colors.primaryForeground },
                      ]}
                    >
                      S{s.n}
                    </ThemedText>
                  </PressableScale>
                );
              })}
            </View>
          ) : null}
        </View>
      </View>
      <View style={styles.seasonActions}>
        <Button
          rounded
          variant="secondary"
          style={wide ? undefined : { flex: 1 }}
          onPress={() => router.push(`/tv/${item.tmdbId}/season/${item.seasonNumber}`)}
        >
          <Tv size={17} color={colors.foreground} />
          <ThemedText style={styles.buttonText}>Open season</ThemedText>
        </Button>
        {!progress.done ? (
          <Button
            rounded
            variant="ghost"
            style={wide ? undefined : { flex: 1 }}
            loading={markSeasonWatched.isPending}
            onPress={markAll}
          >
            <CheckCheck size={17} color={colors.foreground} />
            <ThemedText style={styles.buttonText}>Mark all</ThemedText>
          </Button>
        ) : null}
      </View>
    </Animated.View>
  );
}

function EmptyStretch({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <ThemedText variant="muted" style={{ textAlign: "center" }}>
        {children}
      </ThemedText>
      {action}
    </View>
  );
}

export function CycleGraph({
  cycle,
  settings,
  progress,
  states,
  upNextKey,
  onPickShow,
  onNextCycle,
  advancing,
  onStepY,
}: {
  cycle: Cycle;
  settings: CycleSettings;
  progress: { of: (key: string) => ItemProgress; done: number; total: number; complete: boolean };
  states: Record<string, StepProgress>;
  upNextKey: string | undefined;
  onPickShow: () => void;
  onNextCycle: () => void;
  advancing: boolean;
  /** Reports each step's offset inside the graph, for jumping to it. */
  onStepY: (stepId: string, y: number) => void;
}) {
  const { width, wide } = useLayout();
  const { columns, itemWidth, gap } = useGrid({
    minItemWidth: POSTER_MIN_WIDTH,
    minColumns: 3,
    width: wide ? width - RAIL : width,
  });
  const left = progress.total - progress.done;

  return (
    <View style={{ paddingHorizontal: spacing[4] }}>
      {cycle.steps.map((step, si) => {
        const st = states[step.id];
        const own = cycle.items.filter((i) => i.stepId === step.id);
        return (
          <Stretch
            key={step.id}
            icon={STEP_ICON[step.kind]}
            state={st?.state ?? "upcoming"}
            fraction={st?.fraction ?? 0}
            eyebrow={`Step ${si + 1}${step.kind !== "show" && step.source ? ` • from ${step.source}` : ""}`}
            title={stepTitle(step)}
            aside={`${st?.done ?? 0} of ${st?.total ?? 0}`}
            onY={(y) => onStepY(step.id, y)}
          >
            {step.kind === "show" ? (
              own.length ? (
                <View style={{ gap: spacing[3] }}>
                  {own.map((item) => (
                    <SeasonStop key={item.key} item={item} progress={progress.of(item.key)} settings={settings} />
                  ))}
                </View>
              ) : (
                <EmptyStretch
                  action={
                    <Button rounded onPress={onPickShow}>
                      <Plus size={18} color={colors.primaryForeground} />
                      <ThemedText style={styles.primaryText}>Pick a show</ThemedText>
                    </Button>
                  }
                >
                  {settings.show
                    ? "No seasons left for this cycle. Pick a new show to keep going."
                    : "Pick a show and you'll watch part of it every cycle until it's finished."}
                </EmptyStretch>
              )
            ) : own.length ? (
              <View style={[styles.grid, { columnGap: gap }]}>
                {own.map((item, i) => (
                  <Stop
                    key={item.key}
                    item={item}
                    cycle={cycle}
                    done={progress.of(item.key).done}
                    upNext={item.key === upNextKey}
                    number={i + 1}
                    width={itemWidth}
                    lineTo={i === own.length - 1 ? null : (i + 1) % columns === 0 ? 0 : gap}
                  />
                ))}
              </View>
            ) : (
              <EmptyStretch>
                Nothing unwatched left in “{step.source}”. Choose another list in Edit cycle.
              </EmptyStretch>
            )}
          </Stretch>
        );
      })}

      <Stretch
        last
        icon={Flag}
        state={progress.complete ? "done" : "upcoming"}
        fraction={0}
        eyebrow={
          progress.complete ? "Your next cycle is ready" : `Unlocks after ${left} more ${left === 1 ? "watch" : "watches"}`
        }
        title={`Cycle #${cycle.number + 1}`}
      >
        {progress.complete ? (
          <Button rounded loading={advancing} onPress={onNextCycle} style={{ alignSelf: wide ? "flex-start" : "stretch" }}>
            <Sparkles size={17} color={colors.primaryForeground} />
            <ThemedText style={styles.primaryText}>Start cycle #{cycle.number + 1}</ThemedText>
          </Button>
        ) : null}
      </Stretch>
    </View>
  );
}

const styles = StyleSheet.create({
  overview: { flexDirection: "row", gap: spacing[3], paddingHorizontal: spacing[4] },
  overviewLabel: { flexDirection: "row", justifyContent: "space-between", gap: spacing[1.5], marginTop: spacing[2] },
  overviewText: { fontFamily: fonts.sansMedium, fontSize: 13 },
  track: { height: 5, borderRadius: radius.full, overflow: "hidden", backgroundColor: colors.surface2 },

  rail: {
    position: "absolute",
    left: NODE / 2 - 1,
    top: NODE,
    bottom: 0,
    width: 2,
    backgroundColor: colors.surface2,
  },
  railNode: { position: "absolute", left: -RAIL, top: 0 },
  node: {
    width: NODE,
    height: NODE,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.card,
  },
  stepHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    minHeight: NODE,
    marginBottom: spacing[4],
  },
  stepTitle: { fontFamily: fonts.sansBold, fontSize: 24, lineHeight: 29, letterSpacing: -0.3 },

  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: spacing[5] },
  stopRow: { flexDirection: "row", alignItems: "center", height: 26, marginBottom: spacing[2] },
  stopLine: { position: "absolute", left: 0, top: 12, height: 2 },
  stopDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface2,
  },
  stopNumber: { fontFamily: fonts.sansBold, fontSize: 12, color: colors.mutedForeground },
  upNext: {
    paddingHorizontal: spacing[1.5],
    backgroundColor: colors.background,
    fontFamily: fonts.sansBold,
    fontSize: 12,
    color: colors.primary,
  },
  swap: {
    marginLeft: "auto",
    width: 28,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },

  season: { borderRadius: radius["2xl"], overflow: "hidden", backgroundColor: colors.surface },
  seasonBody: { flexDirection: "row", alignItems: "center", gap: spacing[4], padding: spacing[4] },
  seasonPoster: {
    width: 104,
    height: 156,
    borderRadius: radius.lg,
    overflow: "hidden",
    backgroundColor: colors.card,
  },
  seasonTitle: { fontFamily: fonts.sansBold, fontSize: 24, lineHeight: 29, letterSpacing: -0.3 },
  seasonChips: { flexDirection: "row", flexWrap: "wrap", gap: spacing[1.5], marginTop: spacing[3] },
  seasonChip: {
    borderRadius: radius.full,
    backgroundColor: "rgba(21,25,31,0.72)",
    paddingHorizontal: spacing[2.5],
    paddingVertical: 5,
  },
  seasonChipText: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.mutedForeground },
  seasonActions: { flexDirection: "row", gap: spacing[2], paddingHorizontal: spacing[4], paddingBottom: spacing[4] },

  empty: {
    alignItems: "center",
    gap: spacing[3],
    paddingVertical: spacing[10],
    paddingHorizontal: spacing[6],
    borderRadius: radius["2xl"],
    backgroundColor: colors.surface,
  },
  buttonText: { fontFamily: fonts.sansMedium, fontSize: 15 },
  primaryText: { fontFamily: fonts.sansSemibold, fontSize: 15, color: colors.primaryForeground },
});
