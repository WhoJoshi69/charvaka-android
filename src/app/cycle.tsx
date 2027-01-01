import { useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import Animated from "react-native-reanimated";
import { Database, Pencil, Repeat, Sparkles, Tv } from "lucide-react-native";

import { CycleEditorSheet, ShowPickerSheet } from "@/components/cycle/cycle-sheets";
import { CycleGraph, CycleOverview } from "@/components/cycle/cycle-graph";
import { UpNext } from "@/components/cycle/up-next";
import { MediaCardSkeleton } from "@/components/media-card";
import { Shimmer } from "@/components/shimmer";
import { Button } from "@/components/ui/button";
import { SectionHeader } from "@/components/ui/section-header";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { POSTER_MIN_WIDTH, useGrid } from "@/hooks/use-layout";
import { useRiseIn } from "@/hooks/use-rise-in";
import { haptics } from "@/lib/haptics";
import { IMG } from "@/lib/tmdb";
import { toast } from "@/lib/toast";
import {
  stepStates,
  useCycleActions,
  useCycleProgress,
  useCycles,
  useCycleSettings,
  type CycleItem,
} from "@/lib/cycle";

const NO_ITEMS: CycleItem[] = [];

function LoadingRoad() {
  const { columns, itemWidth, gap } = useGrid({ minItemWidth: POSTER_MIN_WIDTH, minColumns: 3 });
  return (
    <View style={{ paddingHorizontal: spacing[4], gap: spacing[8] }}>
      <Shimmer style={{ height: 360, borderRadius: radius["2xl"] }} />
      <View style={{ flexDirection: "row", gap }}>
        {Array.from({ length: columns }).map((_, i) => (
          <MediaCardSkeleton key={i} width={itemWidth} />
        ))}
      </View>
    </View>
  );
}

export default function CycleScreen() {
  const settingsQ = useCycleSettings();
  const cyclesQ = useCycles();
  const { generate, complete } = useCycleActions();
  const [editorOpen, setEditorOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const graphY = useRef(0);
  const stepY = useRef<Record<string, number>>({});
  const riseStyle = useRiseIn();

  const cycles = cyclesQ.data ?? [];
  const active = cycles.find((c) => c.status === "active") ?? null;
  const past = cycles.filter((c) => c.status === "completed");
  const settings = settingsQ.data;
  const progress = useCycleProgress(active?.items ?? NO_ITEMS);
  const states = useMemo(() => (active ? stepStates(active.steps, active.items, progress.of) : {}), [active, progress]);

  const missingTables = [settingsQ.error, cyclesQ.error].some(
    (e) => e && /does not exist|schema cache|relation/i.test(e.message),
  );
  // Items in step order, so "next" follows the road even after steps are edited.
  const remaining = useMemo(
    () =>
      active
        ? active.steps.flatMap((s) => active.items.filter((i) => i.stepId === s.id && !progress.of(i.key).done))
        : [],
    [active, progress],
  );
  const upNext = remaining[0];
  const loading = settingsQ.isLoading || cyclesQ.isLoading || progress.isLoading;
  const nextNumber = (cycles[0]?.number ?? 0) + 1;

  const start = async () => {
    if (!settings) return;
    haptics.tap();
    try {
      await generate.mutateAsync({ settings, number: nextNumber });
      haptics.success();
      toast.success("Cycle rolled");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't start the cycle");
    }
  };

  const next = async () => {
    if (!active || !settings) return;
    haptics.tap();
    try {
      const res = await complete.mutateAsync({ cycle: active, settings });
      haptics.success();
      toast.success(`Cycle #${res.cycle.number} is up`);
      if (res.showFinished) setPickerOpen(true);
      scroller.current?.scrollTo({ y: 0, animated: true });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't advance");
    }
  };

  const scrollToStep = (id: string) =>
    scroller.current?.scrollTo({ y: graphY.current + (stepY.current[id] ?? 0) - spacing[4], animated: true });

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView ref={scroller} contentContainerStyle={{ paddingBottom: spacing[24] }} showsVerticalScrollIndicator={false}>
        <Animated.View style={[styles.header, riseStyle]}>
          <View style={{ flex: 1 }}>
            <ThemedText variant="eyebrow">Your roadmap</ThemedText>
            <ThemedText style={styles.title}>Cycle{active ? ` #${active.number}` : ""}</ThemedText>
            <ThemedText variant="muted">
              {active && !loading
                ? `${progress.done} of ${progress.total} watched`
                : "Movies, a TV season, stand-up, then around again."}
            </ThemedText>
          </View>
          <Button
            variant="secondary"
            size="icon"
            disabled={!settings}
            onPress={() => setPickerOpen(true)}
            accessibilityLabel={settings?.show ? "Change show" : "Pick show"}
          >
            <Tv size={19} color={colors.foreground} />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            disabled={!settings}
            onPress={() => setEditorOpen(true)}
            accessibilityLabel="Edit cycle"
          >
            <Pencil size={18} color={colors.foreground} />
          </Button>
        </Animated.View>

        {missingTables ? (
          <View style={styles.panel}>
            <Database size={26} color={colors.mutedForeground} />
            <ThemedText style={styles.panelTitle}>Database not set up yet</ThemedText>
            <ThemedText variant="muted" style={{ textAlign: "center" }}>
              Run the cycles migration from the web repo in the Supabase SQL editor.
            </ThemedText>
          </View>
        ) : loading ? (
          <LoadingRoad />
        ) : active && settings ? (
          <>
            <CycleOverview
              steps={active.steps}
              states={states}
              showTitle={active.items.find((i) => i.kind === "season")?.title ?? null}
              onSelect={scrollToStep}
            />
            <View style={{ marginTop: spacing[6] }}>
              {upNext ? (
                <UpNext key={upNext.key} item={upNext} queue={remaining.slice(1, 4)} cycle={active} />
              ) : progress.complete ? (
                <View style={styles.panel}>
                  <ThemedText style={styles.panelTitle}>Cycle complete</ThemedText>
                  <ThemedText variant="muted" style={{ textAlign: "center" }}>
                    You watched all {progress.total}. Time for the next round.
                  </ThemedText>
                  <Button rounded loading={complete.isPending} onPress={next} style={{ marginTop: spacing[2] }}>
                    <Sparkles size={17} color={colors.primaryForeground} />
                    <ThemedText style={styles.primaryText}>Start cycle #{active.number + 1}</ThemedText>
                  </Button>
                </View>
              ) : null}
            </View>
            <View
              style={{ marginTop: spacing[10] }}
              onLayout={(e) => {
                graphY.current = e.nativeEvent.layout.y;
              }}
            >
              <CycleGraph
                key={active.id}
                cycle={active}
                settings={settings}
                progress={progress}
                states={states}
                upNextKey={upNext?.key}
                onPickShow={() => setPickerOpen(true)}
                onNextCycle={next}
                advancing={complete.isPending}
                onStepY={(id, y) => {
                  stepY.current[id] = y;
                }}
              />
            </View>
          </>
        ) : settings && !cyclesQ.error ? (
          <View style={styles.panel}>
            <Repeat size={26} color={colors.mutedForeground} />
            <ThemedText style={styles.panelTitle}>Roll your first cycle</ThemedText>
            <ThemedText variant="muted" style={{ textAlign: "center" }}>
              Random unwatched picks, plus{" "}
              {settings.show ? `season ${settings.next_season} of ${settings.show.title}` : "a TV show you choose"}.
            </ThemedText>
            {!settings.show && settings.steps.some((s) => s.kind === "show") ? (
              <Button rounded variant="secondary" onPress={() => setPickerOpen(true)} style={{ marginTop: spacing[2] }}>
                Pick show first
              </Button>
            ) : null}
            <Button rounded loading={generate.isPending} onPress={start} style={{ marginTop: spacing[1] }}>
              <Sparkles size={17} color={colors.primaryForeground} />
              <ThemedText style={styles.primaryText}>Start cycle #{nextNumber}</ThemedText>
            </Button>
          </View>
        ) : settingsQ.error || cyclesQ.error ? (
          <ThemedText style={{ textAlign: "center", color: colors.destructive }}>
            {(settingsQ.error ?? cyclesQ.error)?.message}
          </ThemedText>
        ) : null}

        {past.length ? (
          <View style={{ marginTop: spacing[12] }}>
            <SectionHeader title="Completed cycles" />
            <View style={{ gap: spacing[3], paddingHorizontal: spacing[4] }}>
              {past.map((c) => {
                const season = c.items.find((it) => it.kind === "season");
                return (
                  <View key={c.id} style={styles.past}>
                    <View style={{ flexDirection: "row", gap: spacing[1.5] }}>
                      {c.items.slice(0, 6).map((it) => (
                        <View key={it.key} style={styles.pastPoster}>
                          {it.poster ? (
                            <Image
                              source={{ uri: IMG(it.poster, "w154") ?? "" }}
                              style={StyleSheet.absoluteFill}
                              contentFit="cover"
                            />
                          ) : null}
                        </View>
                      ))}
                    </View>
                    <View>
                      <ThemedText style={styles.pastTitle}>Cycle #{c.number}</ThemedText>
                      <ThemedText variant="muted" numberOfLines={1}>
                        {c.items.filter((it) => it.kind === "movie").length} movies
                        {season ? ` • ${season.title} S${season.seasonNumber}` : ""}
                        {c.completed_at ? ` • ${new Date(c.completed_at).toLocaleDateString()}` : ""}
                      </ThemedText>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}
      </ScrollView>

      {settings ? (
        <>
          <CycleEditorSheet open={editorOpen} onOpenChange={setEditorOpen} settings={settings} cycle={active} />
          <ShowPickerSheet open={pickerOpen} onOpenChange={setPickerOpen} settings={settings} cycle={active} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing[2],
    paddingHorizontal: spacing[4],
    marginTop: spacing[2],
    marginBottom: spacing[5],
  },
  title: { fontSize: 30, lineHeight: 36, fontFamily: fonts.sansBold },
  panel: {
    marginHorizontal: spacing[4],
    alignItems: "center",
    gap: spacing[2],
    paddingVertical: spacing[12],
    paddingHorizontal: spacing[6],
    borderRadius: radius["2xl"],
    backgroundColor: colors.surface,
  },
  panelTitle: { fontFamily: fonts.sansBold, fontSize: 24, textAlign: "center" },
  primaryText: { fontFamily: fonts.sansSemibold, fontSize: 15, color: colors.primaryForeground },
  past: { gap: spacing[3], padding: spacing[4], borderRadius: radius["2xl"], backgroundColor: colors.surface },
  pastPoster: {
    flex: 1,
    maxWidth: 56,
    aspectRatio: 2 / 3,
    borderRadius: radius.sm,
    overflow: "hidden",
    backgroundColor: colors.card,
  },
  pastTitle: { fontFamily: fonts.sansBold, fontSize: 19 },
});
