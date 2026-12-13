import { useEffect, useMemo, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { useInfiniteQuery, useQueries } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from "react-native";
import { Check, ExternalLink, EyeOff } from "lucide-react-native";

import { MediaCard, MediaCardSkeleton } from "@/components/media-card";
import { PressableScale } from "@/components/ui/pressable-scale";
import { ThemedText } from "@/components/ui/themed-text";
import { POSTER_MIN_WIDTH, useGrid } from "@/hooks/use-layout";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { getListPage, useRecentLists, type ListEntry } from "@/lib/letterboxd";
import { matchQuery, type MatchedItem } from "@/lib/tmdb-match";
import { useTracker } from "@/lib/tracker";

const GAP = spacing[3];
const STEP = 30;

type Cell = { key: string; state: "pending" } | { key: string; state: "item"; item: MatchedItem };

export default function LetterboxdListPage() {
  const { owner, slug } = useLocalSearchParams<{ owner: string; slug: string }>();
  const { columns: COLUMNS, itemWidth: cardWidth } = useGrid({ minItemWidth: POSTER_MIN_WIDTH, gap: GAP, minColumns: 3 });
  const [visible, setVisible] = useState(STEP);
  const [hideTracked, setHideTracked] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const { status } = useTracker();
  const { remember } = useRecentLists();

  const list = useInfiniteQuery({
    queryKey: ["letterboxd-list", owner, slug],
    queryFn: ({ pageParam }) => getListPage({ owner, slug }, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    staleTime: 60 * 60_000,
  });
  const first = list.data?.pages[0];
  const entries: ListEntry[] = useMemo(() => {
    const seen = new Set<string>();
    return (list.data?.pages ?? [])
      .flatMap((p) => p.entries)
      .filter((e) => {
        const k = `${e.name}|${e.year}`;
        return seen.has(k) ? false : (seen.add(k), true);
      });
  }, [list.data]);
  // Letterboxd shows 100 per page, so the total is close enough without loading every page.
  const approxTotal = first ? (first.totalPages > 1 ? `${(first.totalPages - 1) * 100}+` : String(first.entries.length)) : "";

  // Keep the list in "Recently opened" once it has loaded.
  useEffect(() => {
    if (first) remember({ owner, slug, title: first.title, ownerName: first.owner, count: first.totalPages > 1 ? null : first.entries.length });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [first?.title]);

  // Only match what's been scrolled to: 30 at a time against TMDB.
  const shown = entries.slice(0, visible);
  const matches = useQueries({ queries: shown.map((e) => matchQuery(e.name, e.year)) });

  const cells: Cell[] = [];
  const unmatched: ListEntry[] = [];
  let watched = 0;
  let matched = 0;
  shown.forEach((e, i) => {
    const q = matches[i];
    const key = `${e.name}|${e.year}`;
    if (q?.isPending) return void cells.push({ key, state: "pending" });
    const item = q?.data;
    if (!item) return void unmatched.push(e);
    matched++;
    const s = status(item.id, item.kind === "tv" ? "show" : "movie");
    if (s.watched) watched++;
    if (s.hidden) return;
    if (hideTracked && (s.watched || s.watchlist || s.dislikedTrailer || s.lists.length)) return;
    cells.push({ key: `${key}|${item.kind}-${item.id}`, state: "item", item });
  });

  const loadMore = () => {
    // Wait for the current batch to match before asking TMDB for more.
    if (matches.some((q) => q.isPending)) return;
    if (visible < entries.length) setVisible((v) => v + STEP);
    else if (list.hasNextPage && !list.isFetchingNextPage) list.fetchNextPage();
  };
  const moreToCome = visible < entries.length || list.hasNextPage;

  if (list.isError && !first) {
    return (
      <View style={styles.center}>
        <ThemedText variant="muted" style={{ textAlign: "center" }}>
          {(list.error as Error).message}
        </ThemedText>
      </View>
    );
  }

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      data={first ? cells : []}
      key={COLUMNS}
      numColumns={COLUMNS}
      keyExtractor={(c, i) => `${c.key}-${i}`}
      columnWrapperStyle={{ gap: GAP, paddingHorizontal: spacing[4] }}
      ItemSeparatorComponent={() => <View style={{ height: spacing[5] }} />}
      contentContainerStyle={{ paddingBottom: spacing[12] }}
      onEndReachedThreshold={1}
      onEndReached={loadMore}
      renderItem={({ item: c, index }) =>
        c.state === "pending" ? (
          <MediaCardSkeleton width={cardWidth} />
        ) : (
          <MediaCard item={c.item} kind={c.item.kind} index={index % 18} width={cardWidth} />
        )
      }
      ListHeaderComponent={
        <View style={styles.header}>
          <ThemedText variant="eyebrow" style={{ color: colors.primary }}>
            Letterboxd list
          </ThemedText>
          <ThemedText style={styles.title}>{first?.title ?? slug.replace(/-/g, " ")}</ThemedText>
          {first ? (
            <ThemedText variant="muted">
              by {first.owner} • {approxTotal} titles
            </ThemedText>
          ) : null}
          {first?.description ? (
            <Pressable onPress={() => setExpanded((v) => !v)} style={{ marginTop: spacing[3] }}>
              <ThemedText variant="muted" numberOfLines={expanded ? undefined : 3} style={{ fontSize: 14, lineHeight: 20 }}>
                {first.description}
              </ThemedText>
            </Pressable>
          ) : null}

          {first ? (
            <>
              {matched ? (
                <View style={styles.progress}>
                  <View style={styles.progressRow}>
                    <ThemedText style={{ fontFamily: fonts.sansMedium }}>Your progress</ThemedText>
                    <ThemedText variant="muted">
                      {watched} / {matched}
                      {moreToCome ? "+" : ""} watched
                    </ThemedText>
                  </View>
                  <View style={styles.track}>
                    <View style={[styles.fill, { width: `${(watched / Math.max(matched, 1)) * 100}%` }]} />
                  </View>
                </View>
              ) : null}
              <View style={styles.actions}>
                <PressableScale
                  scaleTo={0.95}
                  onPress={() => setHideTracked((v) => !v)}
                  style={[styles.chip, hideTracked && styles.chipActive]}
                >
                  {hideTracked ? (
                    <Check size={15} color={colors.primaryMutedForeground} />
                  ) : (
                    <EyeOff size={15} color={colors.foreground} />
                  )}
                  <ThemedText style={[styles.chipText, hideTracked && { color: colors.primaryMutedForeground }]}>
                    Hide tracked
                  </ThemedText>
                </PressableScale>
                <PressableScale
                  scaleTo={0.95}
                  onPress={() => WebBrowser.openBrowserAsync(`https://letterboxd.com/${owner}/list/${slug}/`)}
                  style={styles.chip}
                >
                  <ExternalLink size={15} color={colors.foreground} />
                  <ThemedText style={styles.chipText}>Open on Letterboxd</ThemedText>
                </PressableScale>
              </View>
            </>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        list.isLoading ? (
          <View style={styles.skeletons}>
            {Array.from({ length: 9 }).map((_, i) => (
              <MediaCardSkeleton key={i} width={cardWidth} />
            ))}
          </View>
        ) : hideTracked && matched ? (
          <ThemedText variant="muted" style={styles.note}>
            You've tracked everything loaded so far.
          </ThemedText>
        ) : undefined
      }
      ListFooterComponent={
        <View>
          {list.isFetchingNextPage ? <ActivityIndicator color={colors.primary} style={{ marginTop: spacing[6] }} /> : null}
          {unmatched.length ? (
            <View style={styles.unmatched}>
              <ThemedText variant="eyebrow" style={{ marginBottom: spacing[2] }}>
                Couldn't match on TMDB ({unmatched.length})
              </ThemedText>
              <View style={styles.unmatchedChips}>
                {unmatched.map((e) => (
                  <View key={`${e.name}|${e.year}`} style={styles.unmatchedChip}>
                    <ThemedText variant="muted" style={{ fontSize: 12 }}>
                      {e.name}
                      {e.year ? ` (${e.year})` : ""}
                    </ThemedText>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing[8], backgroundColor: colors.background },
  header: { paddingHorizontal: spacing[4], paddingTop: spacing[2], paddingBottom: spacing[5] },
  title: { fontSize: 30, lineHeight: 36, fontFamily: fonts.sansBold },
  progress: { marginTop: spacing[4], padding: spacing[4], borderRadius: radius.xl, backgroundColor: colors.surface, gap: spacing[2.5] },
  progressRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.surface2, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.primary },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing[2], marginTop: spacing[4] },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[1.5],
    paddingHorizontal: spacing[3],
    height: 36,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primaryMuted },
  chipText: { fontSize: 13, fontFamily: fonts.sansMedium },
  skeletons: { flexDirection: "row", flexWrap: "wrap", gap: GAP, rowGap: spacing[5], paddingHorizontal: spacing[4] },
  note: { textAlign: "center", padding: spacing[8] },
  unmatched: { paddingHorizontal: spacing[4], marginTop: spacing[8] },
  unmatchedChips: { flexDirection: "row", flexWrap: "wrap", gap: spacing[2] },
  unmatchedChip: {
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[1],
    borderRadius: radius.full,
    backgroundColor: colors.surface,
  },
});
