import { useEffect, useMemo, useRef, useState } from "react";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { FlatList, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { addDays, differenceInCalendarDays, format, isToday, parseISO } from "date-fns";
import { CalendarX } from "lucide-react-native";

import { MediaCard, MediaCardSkeleton } from "@/components/media-card";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ThemedText } from "@/components/ui/themed-text";
import { POSTER_MIN_WIDTH, useGrid } from "@/hooks/use-layout";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { haptics } from "@/lib/haptics";
import { languageName, releasesOnDate, type MediaKind, type ReleaseRegion, type TmdbItem } from "@/lib/tmdb";
import { useVisibleItems } from "@/lib/tracker";

const toKey = (d: Date) => format(d, "yyyy-MM-dd");

// The strip covers two weeks back and two months ahead of today.
const DAYS_BACK = 14;
const DAYS_AHEAD = 60;
const PILL_WIDTH = 56;
const PILL_GAP = spacing[2];
const GAP = spacing[3];

const SOURCES: { kind: MediaKind; region: ReleaseRegion }[] = [
  { kind: "movie", region: "global" },
  { kind: "movie", region: "IN" },
  { kind: "tv", region: "global" },
  { kind: "tv", region: "IN" },
];

const queriesFor = (date: string) =>
  SOURCES.map(({ kind, region }) => ({
    queryKey: ["releases", kind, region, date],
    queryFn: () => releasesOnDate(date, kind, region),
    staleTime: 5 * 60_000,
  }));

function DayPill({ date, active, onPress }: { date: Date; active: boolean; onPress: () => void }) {
  const today = isToday(date);
  return (
    <Pressable onPress={onPress} style={[styles.pill, active && styles.pillActive]}>
      <ThemedText style={[styles.pillWeekday, active && styles.pillTextActive]}>
        {today ? "TODAY" : format(date, "EEE").toUpperCase()}
      </ThemedText>
      <ThemedText style={[styles.pillDay, active && styles.pillTextActive]}>{format(date, "d")}</ThemedText>
      <ThemedText style={[styles.pillMonth, active && styles.pillTextActive]}>{format(date, "MMM")}</ThemedText>
    </Pressable>
  );
}

export default function ReleasesPage() {
  const { itemWidth: cardWidth } = useGrid({ minItemWidth: POSTER_MIN_WIDTH, gap: GAP, minColumns: 3 });
  const qc = useQueryClient();
  const [date, setDate] = useState(() => toKey(new Date()));
  const [kind, setKind] = useState<"all" | MediaKind>("all");
  const stripRef = useRef<FlatList<Date>>(null);

  const days = useMemo(() => {
    const start = addDays(new Date(), -DAYS_BACK);
    return Array.from({ length: DAYS_BACK + DAYS_AHEAD + 1 }, (_, i) => addDays(start, i));
  }, []);
  const selectedIndex = Math.max(0, differenceInCalendarDays(parseISO(date), days[0]));

  // Keep the chosen day in the middle of the strip.
  useEffect(() => {
    stripRef.current?.scrollToIndex({ index: selectedIndex, viewPosition: 0.5, animated: true });
  }, [selectedIndex]);

  // Warm up the neighbouring days so stepping through the week feels instant.
  useEffect(() => {
    for (const offset of [-1, 1]) {
      const next = toKey(addDays(parseISO(date), offset));
      for (const q of queriesFor(next)) qc.prefetchQuery(q);
    }
  }, [date, qc]);

  const results = useQueries({ queries: queriesFor(date) });
  const isLoading = results.some((r) => r.isLoading);

  const merged = useMemo(() => {
    const seen = new Set<string>();
    const out: TmdbItem[] = [];
    results.forEach((r, i) => {
      for (const item of r.data?.results ?? []) {
        const key = `${SOURCES[i].kind}-${item.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ ...item, media_type: SOURCES[i].kind });
      }
    });
    return out;
    // useQueries returns a new array each render; the data objects are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results.map((r) => r.dataUpdatedAt).join()]);

  const visible = useVisibleItems(merged);
  const filtered = kind === "all" ? visible : visible.filter((i) => i.media_type === kind);
  const counts = {
    movie: visible.filter((i) => i.media_type === "movie").length,
    tv: visible.filter((i) => i.media_type === "tv").length,
  };

  // Group by original language, biggest groups first.
  const groups = useMemo(() => {
    const map = new Map<string, TmdbItem[]>();
    for (const item of filtered) {
      const lang = item.original_language ?? "";
      map.set(lang, [...(map.get(lang) ?? []), item]);
    }
    return [...map.entries()].sort(
      (a, b) => b[1].length - a[1].length || languageName(a[0]).localeCompare(languageName(b[0])),
    );
  }, [filtered]);
  const selected = parseISO(date);
  const pick = (d: Date) => {
    const key = toKey(d);
    if (key === date) return;
    haptics.select();
    setDate(key);
  };

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: spacing[12] }}
      stickyHeaderIndices={[1]}
    >
      <View style={styles.header}>
        <ThemedText variant="eyebrow" style={{ color: colors.primary }}>
          Releases
        </ThemedText>
        <ThemedText style={styles.title}>
          {isToday(selected) ? "Today" : format(selected, "EEEE")}
          <ThemedText style={[styles.title, { color: colors.mutedForeground }]}>{`, ${format(selected, "d MMM")}`}</ThemedText>
        </ThemedText>
        <ThemedText variant="muted">{isLoading ? "Loading…" : `${visible.length} releases`}</ThemedText>
      </View>

      <View style={styles.sticky}>
        <FlatList
          ref={stripRef}
          horizontal
          data={days}
          keyExtractor={(d) => toKey(d)}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: spacing[4], gap: PILL_GAP }}
          initialScrollIndex={selectedIndex}
          getItemLayout={(_, index) => ({
            length: PILL_WIDTH + PILL_GAP,
            offset: spacing[4] + (PILL_WIDTH + PILL_GAP) * index,
            index,
          })}
          onScrollToIndexFailed={() => {}}
          renderItem={({ item }) => <DayPill date={item} active={toKey(item) === date} onPress={() => pick(item)} />}
        />
        <View style={{ paddingHorizontal: spacing[4], marginTop: spacing[3] }}>
          <SegmentedTabs
            stretch
            value={kind}
            onChange={setKind}
            options={[
              { value: "all", label: "All" },
              { value: "movie", label: `Movies${isLoading ? "" : ` (${counts.movie})`}` },
              { value: "tv", label: `TV${isLoading ? "" : ` (${counts.tv})`}` },
            ]}
          />
        </View>
      </View>

      {isLoading ? (
        <View style={styles.grid}>
          {Array.from({ length: 9 }).map((_, i) => (
            <MediaCardSkeleton key={i} width={cardWidth} />
          ))}
        </View>
      ) : groups.length === 0 ? (
        <View style={styles.empty}>
          <CalendarX size={24} color={colors.mutedForeground} />
          <ThemedText variant="muted" style={{ marginTop: spacing[2] }}>
            No releases found for this day.
          </ThemedText>
        </View>
      ) : (
        groups.map(([lang, items]) => (
          <View key={lang} style={{ marginTop: spacing[5] }}>
            <View style={styles.groupHeader}>
              <ThemedText style={styles.groupTitle}>{languageName(lang)}</ThemedText>
              <ThemedText variant="muted">{items.length}</ThemedText>
            </View>
            <View style={styles.grid}>
              {items.map((item, i) => (
                <MediaCard key={`${item.media_type}-${item.id}`} item={item} index={i} width={cardWidth} />
              ))}
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing[4], paddingTop: spacing[2], paddingBottom: spacing[4] },
  title: { fontSize: 30, lineHeight: 36, fontFamily: fonts.sansBold },
  sticky: { backgroundColor: colors.background, paddingBottom: spacing[3] },
  pill: {
    width: PILL_WIDTH,
    paddingVertical: spacing[2],
    alignItems: "center",
    borderRadius: radius.xl,
    backgroundColor: colors.card,
  },
  pillActive: { backgroundColor: colors.primary },
  pillWeekday: { fontSize: 10, fontFamily: fonts.sansSemibold, color: colors.mutedForeground, letterSpacing: 0.5 },
  pillDay: { fontSize: 20, lineHeight: 26, fontFamily: fonts.sansBold },
  pillMonth: { fontSize: 11, color: colors.mutedForeground },
  pillTextActive: { color: colors.primaryForeground },
  groupHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: spacing[2],
    paddingHorizontal: spacing[4],
    marginBottom: spacing[3],
  },
  groupTitle: { fontSize: 20, fontFamily: fonts.sansBold },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: GAP,
    rowGap: spacing[5],
    paddingHorizontal: spacing[4],
  },
  empty: { alignItems: "center", paddingVertical: spacing[16] },
});
