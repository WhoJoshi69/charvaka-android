import { useMemo, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { ActivityIndicator, FlatList, StyleSheet, View } from "react-native";
import { Image } from "expo-image";

import { MediaCard, MediaCardSkeleton } from "@/components/media-card";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ThemedText } from "@/components/ui/themed-text";
import { POSTER_MIN_WIDTH, useGrid } from "@/hooks/use-layout";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import {
  IMG,
  discoverByCompany,
  discoverByNetwork,
  discoverTvByCompany,
  getCompany,
  getNetwork,
  type MediaKind,
} from "@/lib/tmdb";
import { useVisibleItems } from "@/lib/tracker";

const GAP = spacing[3];

export default function CompanyPage() {
  const { id, kind: kindParam } = useLocalSearchParams<{ id: string; kind?: string }>();
  const isNetwork = kindParam === "network";
  const companyId = Number(id);
  const { columns: COLUMNS, itemWidth: cardWidth } = useGrid({ minItemWidth: POSTER_MIN_WIDTH, gap: GAP, minColumns: 3 });
  // Networks only make TV; studios get a Movies / TV switch.
  const [media, setMedia] = useState<MediaKind>(isNetwork ? "tv" : "movie");

  const info = useQuery({
    queryKey: ["company-info", isNetwork ? "network" : "company", companyId],
    queryFn: () => (isNetwork ? getNetwork(companyId) : getCompany(companyId)),
    enabled: Number.isFinite(companyId),
    staleTime: 24 * 60 * 60_000,
  });

  const titles = useInfiniteQuery({
    queryKey: ["company", isNetwork ? "network" : "company", companyId, media],
    queryFn: ({ pageParam }) =>
      isNetwork
        ? discoverByNetwork(companyId, pageParam)
        : media === "tv"
          ? discoverTvByCompany(companyId, pageParam)
          : discoverByCompany(companyId, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.total_pages ? last.page + 1 : undefined),
    enabled: Number.isFinite(companyId),
    staleTime: 3e5,
  });

  const merged = useMemo(() => {
    const seen = new Set<number>();
    return (titles.data?.pages ?? [])
      .flatMap((p) => p.results)
      .filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)));
  }, [titles.data]);
  const results = useVisibleItems(merged, media);
  const total = titles.data?.pages[0]?.total_results;
  const logo = IMG(info.data?.logo_path, "w300");

  const header = (
    <View style={styles.header}>
      {logo ? (
        <View style={styles.logoCard}>
          <Image source={{ uri: logo }} style={{ width: "100%", height: "100%" }} contentFit="contain" />
        </View>
      ) : null}
      <ThemedText variant="eyebrow" style={{ color: colors.primary, marginTop: logo ? spacing[4] : 0 }}>
        {isNetwork ? "Network" : "Studio"}
      </ThemedText>
      <ThemedText style={styles.title}>{info.data?.name ?? " "}</ThemedText>
      {total !== undefined ? <ThemedText variant="muted">{total.toLocaleString()} titles</ThemedText> : null}
      {!isNetwork ? (
        <View style={{ marginTop: spacing[4] }}>
          <SegmentedTabs
            stretch
            value={media}
            onChange={setMedia}
            options={[
              { value: "movie", label: "Movies" },
              { value: "tv", label: "TV shows" },
            ]}
          />
        </View>
      ) : null}
    </View>
  );

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      data={titles.isLoading ? [] : results}
      key={`${media}-${COLUMNS}`}
      numColumns={COLUMNS}
      keyExtractor={(item) => `${media}-${item.id}`}
      columnWrapperStyle={{ gap: GAP, paddingHorizontal: spacing[4] }}
      ItemSeparatorComponent={() => <View style={{ height: spacing[5] }} />}
      contentContainerStyle={{ paddingBottom: spacing[12] }}
      ListHeaderComponent={header}
      onEndReachedThreshold={0.8}
      onEndReached={() => {
        if (titles.hasNextPage && !titles.isFetchingNextPage) titles.fetchNextPage();
      }}
      renderItem={({ item, index }) => <MediaCard item={item} kind={media} index={index % 20} width={cardWidth} />}
      ListEmptyComponent={
        titles.isLoading ? (
          <View style={styles.skeletonGrid}>
            {Array.from({ length: 9 }).map((_, i) => (
              <MediaCardSkeleton key={i} width={cardWidth} />
            ))}
          </View>
        ) : (
          <ThemedText variant="muted" style={styles.empty}>
            Nothing here yet.
          </ThemedText>
        )
      }
      ListFooterComponent={
        titles.isFetchingNextPage ? <ActivityIndicator color={colors.primary} style={{ marginTop: spacing[6] }} /> : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing[4], paddingTop: spacing[2], paddingBottom: spacing[5] },
  logoCard: {
    alignSelf: "flex-start",
    width: 180,
    height: 84,
    borderRadius: radius.xl,
    backgroundColor: "rgba(255,255,255,0.94)",
    paddingHorizontal: spacing[5],
    paddingVertical: spacing[3],
  },
  title: { fontSize: 30, lineHeight: 36, fontFamily: fonts.sansBold },
  skeletonGrid: { flexDirection: "row", flexWrap: "wrap", gap: GAP, paddingHorizontal: spacing[4] },
  empty: { textAlign: "center", padding: spacing[10] },
});
