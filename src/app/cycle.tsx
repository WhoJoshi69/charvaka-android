import { useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { ArrowRight, Database, Film, Mic, Pencil, Repeat, Sparkles, Tv } from "lucide-react-native";

import { CycleEditorSheet, ShowPickerSheet } from "@/components/cycle/cycle-sheets";
import { CycleGraph, stepStates, toneColor } from "@/components/cycle/cycle-graph";
import { Shimmer } from "@/components/shimmer";
import { Button } from "@/components/ui/button";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { haptics } from "@/lib/haptics";
import { toast } from "@/lib/toast";
import {
  STEP_META,
  useCycleActions,
  useCycleProgress,
  useCycles,
  useCycleSettings,
  type CycleItem,
  type StepKind,
} from "@/lib/cycle";

const STEP_ICON: Record<StepKind, typeof Film> = { movies: Film, show: Tv, standups: Mic };
const NO_ITEMS: CycleItem[] = [];

function Ring({ pct, done, label }: { pct: number; done: boolean; label: string }) {
  const size = 72;
  const stroke = 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(251,138,44,0.18)" strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={done ? colors.chart4 : colors.primary}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c - (pct / 100) * c}
        />
      </Svg>
      <ThemedText style={{ fontFamily: fonts.sansBold, fontSize: 17 }}>{Math.round(pct)}%</ThemedText>
      <ThemedText variant="muted" style={{ fontSize: 9 }}>
        {label}
      </ThemedText>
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

  const cycles = cyclesQ.data ?? [];
  const active = cycles.find((c) => c.status === "active") ?? null;
  const past = cycles.filter((c) => c.status === "completed");
  const settings = settingsQ.data;
  const progress = useCycleProgress(active?.items ?? NO_ITEMS);
  const states = useMemo(() => (active ? stepStates(active.steps, active.items, progress) : {}), [active, progress]);

  const missingTables = [settingsQ.error, cyclesQ.error].some(
    (e) => e && /does not exist|schema cache|relation/i.test(e.message),
  );
  const pct = progress.total ? (progress.done / progress.total) * 100 : 0;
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

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView ref={scroller} contentContainerStyle={{ paddingBottom: spacing[24] }} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInDown.duration(450)} style={styles.header}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Repeat size={13} color={colors.primary} />
              <ThemedText variant="eyebrow" style={{ letterSpacing: 2 }}>
                THE ROTATION
              </ThemedText>
            </View>
            <ThemedText style={styles.title}>
              Cycle{active ? <ThemedText style={[styles.title, { color: colors.mutedForeground }]}> #{active.number}</ThemedText> : null}
            </ThemedText>
            <ThemedText variant="muted" style={{ fontSize: 13 }}>
              Watch everything so nothing gets neglected.
            </ThemedText>
          </View>
          {active ? <Ring pct={pct} done={progress.complete} label={`${progress.done}/${progress.total}`} /> : null}
        </Animated.View>

        {settings ? (
          <View style={styles.toolbar}>
            <Button rounded size="sm" variant="secondary" onPress={() => setEditorOpen(true)}>
              <Pencil size={14} color={colors.foreground} />
              <ThemedText style={styles.toolbarText}>Edit cycle</ThemedText>
            </Button>
            <Button rounded size="sm" variant="secondary" onPress={() => setPickerOpen(true)}>
              <Tv size={14} color={colors.foreground} />
              <ThemedText style={styles.toolbarText}>{settings.show ? "Change show" : "Pick show"}</ThemedText>
            </Button>
          </View>
        ) : null}

        {settings ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
            {(active?.steps ?? settings.steps).map((s, i) => {
              const Icon = STEP_ICON[s.kind];
              const st = states[s.id];
              const tone = st ? toneColor(st.state) : colors.mutedForeground;
              return (
                <View key={s.id} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  {i > 0 ? <ArrowRight size={14} color="rgba(255,255,255,0.25)" /> : null}
                  <View
                    style={[
                      styles.stripChip,
                      st?.state === "active" && { borderColor: colors.primary, backgroundColor: colors.primarySoft },
                      st?.state === "done" && { borderColor: "rgba(76,199,106,0.45)", backgroundColor: "rgba(76,199,106,0.1)" },
                    ]}
                  >
                    <Icon size={13} color={st?.state === "upcoming" || !st ? colors.mutedForeground : tone} />
                    <ThemedText style={{ fontSize: 12, fontFamily: fonts.sansMedium }} numberOfLines={1}>
                      {s.kind === "show" && settings.show
                        ? settings.show.title
                        : `${s.count} ${s.count === 1 ? STEP_META[s.kind].noun : STEP_META[s.kind].plural}`}
                    </ThemedText>
                    {st ? (
                      <ThemedText variant="muted" style={{ fontSize: 11 }}>
                        {st.done}/{st.total}
                      </ThemedText>
                    ) : null}
                  </View>
                </View>
              );
            })}
            <ArrowRight size={14} color="rgba(255,255,255,0.25)" />
            <Repeat size={14} color="rgba(255,255,255,0.35)" />
          </ScrollView>
        ) : null}

        <View style={{ marginTop: spacing[6] }}>
          {missingTables ? (
            <View style={styles.panel}>
              <Database size={28} color={colors.primary} />
              <ThemedText style={styles.panelTitle}>Database not set up yet</ThemedText>
              <ThemedText variant="muted" style={{ textAlign: "center", fontSize: 13 }}>
                Run the cycles migration from the web repo in the Supabase SQL editor.
              </ThemedText>
            </View>
          ) : settingsQ.isLoading || cyclesQ.isLoading || progress.isLoading ? (
            <View style={{ paddingHorizontal: spacing[4], gap: spacing[3] }}>
              {Array.from({ length: 4 }).map((_, i) => (
                <Shimmer key={i} style={{ height: 120, borderRadius: radius["2xl"] }} />
              ))}
            </View>
          ) : active && settings ? (
            <CycleGraph
              key={active.id}
              cycle={active}
              settings={settings}
              progress={progress}
              complete={progress.complete}
              onPickShow={() => setPickerOpen(true)}
              onNextCycle={next}
              advancing={complete.isPending}
            />
          ) : settings ? (
            <Animated.View entering={FadeInDown.duration(600)} style={styles.panel}>
              <View style={styles.emptyIcon}>
                <Repeat size={30} color={colors.primary} />
              </View>
              <ThemedText style={styles.panelTitle}>Roll your first cycle</ThemedText>
              <ThemedText variant="muted" style={{ textAlign: "center", fontSize: 13 }}>
                Random unwatched picks, plus{" "}
                {settings.show ? `season ${settings.next_season} of ${settings.show.title}` : "a TV show you choose"}.
              </ThemedText>
              {!settings.show && settings.steps.some((s) => s.kind === "show") ? (
                <Button rounded variant="secondary" onPress={() => setPickerOpen(true)} style={{ marginTop: spacing[2] }}>
                  Pick show first
                </Button>
              ) : null}
              <Button rounded loading={generate.isPending} onPress={start} style={{ marginTop: spacing[1] }}>
                <Sparkles size={16} color={colors.primaryForeground} />
                <ThemedText style={{ color: colors.primaryForeground, fontFamily: fonts.sansSemibold }}>
                  Start cycle #{nextNumber}
                </ThemedText>
              </Button>
            </Animated.View>
          ) : settingsQ.error || cyclesQ.error ? (
            <ThemedText style={{ textAlign: "center", color: colors.destructive }}>
              {(settingsQ.error ?? cyclesQ.error)?.message}
            </ThemedText>
          ) : null}
        </View>

        {past.length ? (
          <View style={{ marginTop: spacing[12], paddingHorizontal: spacing[4] }}>
            <ThemedText style={{ fontFamily: fonts.sansBold, fontSize: 22, marginBottom: spacing[3] }}>
              Completed cycles
            </ThemedText>
            <View style={{ gap: spacing[2] }}>
              {past.map((c) => {
                const season = c.items.find((it) => it.kind === "season");
                return (
                  <View key={c.id} style={styles.pastRow}>
                    <ThemedText style={{ fontFamily: fonts.sansBold, fontSize: 26, color: colors.mutedForeground }}>
                      #{c.number}
                    </ThemedText>
                    <View style={{ flex: 1 }}>
                      <ThemedText numberOfLines={1} style={{ fontSize: 14 }}>
                        {c.items.filter((it) => it.kind === "movie").length} movies
                        {season ? ` · ${season.title} S${season.seasonNumber}` : ""}
                      </ThemedText>
                      <ThemedText variant="muted" style={{ fontSize: 12 }}>
                        {new Date(c.created_at).toLocaleDateString()} →{" "}
                        {c.completed_at ? new Date(c.completed_at).toLocaleDateString() : "—"}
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
    gap: spacing[3],
    paddingHorizontal: spacing[4],
    paddingTop: spacing[2],
  },
  title: { fontFamily: fonts.sansBold, fontSize: 40, lineHeight: 46 },
  toolbar: { flexDirection: "row", gap: spacing[2], paddingHorizontal: spacing[4], marginTop: spacing[4] },
  toolbarText: { fontSize: 13, fontFamily: fonts.sansMedium },
  strip: { gap: 6, alignItems: "center", paddingHorizontal: spacing[4], paddingTop: spacing[4] },
  stripChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing[3],
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    maxWidth: 220,
  },
  panel: {
    marginHorizontal: spacing[4],
    alignItems: "center",
    gap: spacing[2],
    padding: spacing[6],
    borderRadius: radius["2xl"],
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  panelTitle: { fontFamily: fonts.sansBold, fontSize: 24, textAlign: "center" },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing[2],
  },
  pastRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    padding: spacing[3],
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
  },
});
