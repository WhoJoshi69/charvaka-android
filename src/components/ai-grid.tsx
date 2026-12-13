import { useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { ActivityIndicator, FlatList, StyleSheet, View } from "react-native";

import { CharvakaMark } from "@/components/charvaka-mark";
import { MediaCard, MediaCardSkeleton } from "@/components/media-card";
import { ThemedText } from "@/components/ui/themed-text";
import { POSTER_MIN_WIDTH, useGrid } from "@/hooks/use-layout";
import { colors, fonts, spacing } from "@/constants/theme";
import { getSimilarPage, getTagPage, type AiItem } from "@/lib/bestsimilar";
import { useVisibleItems } from "@/lib/tracker";

const GAP = spacing[3];

/** Infinite grid of AI picks: either a theme ("tag") or titles similar to one title. */
export function AiGrid({ mode, slug, title }: { mode: "tag" | "similar"; slug: string; title?: string }) {
  const { columns: COLUMNS, itemWidth: cardWidth } = useGrid({ minItemWidth: POSTER_MIN_WIDTH, gap: GAP, minColumns: 3 });

  const q = useInfiniteQuery({
    queryKey: ["ai", mode, slug],
    queryFn: ({ pageParam }) => (mode === "tag" ? getTagPage(slug, pageParam) : getSimilarPage(slug, pageParam)),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    staleTime: 24 * 60 * 60_000,
    maxPages: 10,
  });

  const merged = useMemo(() => {
    const seen = new Set<string>();
    return (q.data?.pages ?? [])
      .flatMap((p) => p.items)
      .filter((r) => {
        const key = `${r.kind}-${r.id}`;
        return seen.has(key) ? false : (seen.add(key), true);
      });
  }, [q.data]);
  const items = useVisibleItems(merged) as AiItem[];

  const heading =
    mode === "tag"
      ? (title || q.data?.pages[0]?.title || slug.replace(/^\d+-/, "").replace(/-/g, " "))
      : `Like ${title || slug.replace(/^\d+-/, "").replace(/-/g, " ")}`;

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      data={q.isLoading ? [] : items}
      key={COLUMNS}
      numColumns={COLUMNS}
      keyExtractor={(r) => `${r.kind}-${r.id}`}
      columnWrapperStyle={{ gap: GAP, paddingHorizontal: spacing[4] }}
      ItemSeparatorComponent={() => <View style={{ height: spacing[5] }} />}
      contentContainerStyle={{ paddingBottom: spacing[12] }}
      onEndReachedThreshold={1}
      onEndReached={() => {
        if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage();
      }}
      ListHeaderComponent={
        <View style={styles.header}>
          <View style={styles.eyebrowRow}>
            <CharvakaMark size={16} />
            <ThemedText variant="eyebrow" style={{ color: colors.primary }}>
              {mode === "tag" ? "AI theme" : "AI picks"}
            </ThemedText>
          </View>
          <ThemedText style={styles.title}>{heading}</ThemedText>
          {!q.isLoading && items.length ? (
            <ThemedText variant="muted">
              {mode === "tag" ? "Titles that match this theme, mood or trope." : "Titles with a similar plot, mood and style."}
            </ThemedText>
          ) : null}
        </View>
      }
      renderItem={({ item, index }) => (
        <MediaCard item={item} kind={item.kind} index={index % 18} width={cardWidth} />
      )}
      ListEmptyComponent={
        q.isLoading ? (
          <View style={styles.skeletons}>
            {Array.from({ length: 9 }).map((_, i) => (
              <MediaCardSkeleton key={i} width={cardWidth} />
            ))}
          </View>
        ) : (
          <ThemedText variant="muted" style={styles.empty}>
            {q.isError ? "Couldn't load picks right now. Try again in a bit." : "No picks found."}
          </ThemedText>
        )
      }
      ListFooterComponent={
        q.isFetchingNextPage ? <ActivityIndicator color={colors.primary} style={{ marginTop: spacing[6] }} /> : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing[4], paddingTop: spacing[2], paddingBottom: spacing[5], gap: spacing[1] },
  eyebrowRow: { flexDirection: "row", alignItems: "center", gap: spacing[1.5] },
  title: { fontSize: 30, lineHeight: 36, fontFamily: fonts.sansBold, textTransform: "capitalize" },
  skeletons: { flexDirection: "row", flexWrap: "wrap", gap: GAP, paddingHorizontal: spacing[4], rowGap: spacing[5] },
  empty: { textAlign: "center", padding: spacing[10] },
});
