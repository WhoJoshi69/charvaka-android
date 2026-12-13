import { useMemo, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Play } from "lucide-react-native";

import { useFranchiseProgress } from "@/components/franchise-card";
import { MediaCard } from "@/components/media-card";
import { PressableScale } from "@/components/ui/pressable-scale";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ThemedText } from "@/components/ui/themed-text";
import { POSTER_MIN_WIDTH, useGrid } from "@/hooks/use-layout";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { getFranchise, partDate, type FranchisePart, type FranchisesPage } from "@/lib/franchises";
import { IMG, yearOf } from "@/lib/tmdb";
import { useTracker } from "@/lib/tracker";

const GAP = spacing[3];
const today = () => new Date().toISOString().slice(0, 10);

export default function FranchisePage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { columns: COLUMNS, itemWidth: cardWidth } = useGrid({ minItemWidth: POSTER_MIN_WIDTH, gap: GAP, minColumns: 3 });
  const [order, setOrder] = useState<"release" | "rating">("release");
  const [expanded, setExpanded] = useState(false);

  const { data: franchise, isLoading } = useQuery({
    queryKey: ["franchises", "detail", id],
    queryFn: () => getFranchise(id),
    staleTime: 24 * 60 * 60_000,
    // Show the copy from the list straight away while the full one loads.
    placeholderData: () =>
      qc
        .getQueryData<InfiniteData<FranchisesPage>>(["franchises", "featured"])
        ?.pages.flatMap((p) => p.results)
        .find((f) => String(f.id) === id),
  });

  const { status } = useTracker();
  const parts = useMemo(() => {
    const list = [...(franchise?.parts ?? [])];
    return order === "release"
      ? list.sort((a, b) => (partDate(a) || "9999").localeCompare(partDate(b) || "9999"))
      : list.sort((a, b) => (b.vote_average ?? 0) - (a.vote_average ?? 0));
  }, [franchise, order]);
  const { watched, total } = useFranchiseProgress(parts);

  // The first released part, in story order, that hasn't been watched yet.
  const nextUp = useMemo(
    () =>
      [...(franchise?.parts ?? [])]
        .sort((a, b) => partDate(a).localeCompare(partDate(b)))
        .find(
          (p) =>
            partDate(p) &&
            partDate(p) <= today() &&
            !status(p.id, p.media_type === "tv" ? "show" : "movie").watched,
        ),
    [franchise, status],
  );

  if (isLoading || !franchise) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const years = parts.map((p) => yearOf(p)).filter((y): y is number => !!y);
  const span = years.length
    ? Math.min(...years) === Math.max(...years)
      ? String(years[0])
      : `${Math.min(...years)} – ${Math.max(...years)}`
    : "";
  const backdrop = IMG(franchise.backdrop_path, "w1280");
  const open = (p: FranchisePart) => router.push(p.media_type === "tv" ? `/tv/${p.id}` : `/movie/${p.id}`);

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      data={parts}
      key={`${order}-${COLUMNS}`}
      numColumns={COLUMNS}
      keyExtractor={(p) => `${p.media_type}-${p.id}`}
      columnWrapperStyle={{ gap: GAP, paddingHorizontal: spacing[4] }}
      ItemSeparatorComponent={() => <View style={{ height: spacing[5] }} />}
      contentContainerStyle={{ paddingBottom: spacing[12] }}
      ListHeaderComponent={
        <View>
          <View style={styles.hero}>
            {backdrop ? <Image source={{ uri: backdrop }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
            <LinearGradient colors={["rgba(21,25,31,0.35)", colors.background]} style={StyleSheet.absoluteFill} />
            <View style={styles.heroContent}>
              <ThemedText variant="eyebrow" style={{ color: colors.primary }}>
                Franchise
              </ThemedText>
              <ThemedText style={styles.title}>{franchise.name}</ThemedText>
              <ThemedText variant="muted">
                {total} titles
                {span ? ` • ${span}` : ""}
              </ThemedText>
            </View>
          </View>

          {franchise.overview ? (
            <Pressable onPress={() => setExpanded((v) => !v)} style={{ paddingHorizontal: spacing[4] }}>
              <ThemedText variant="muted" numberOfLines={expanded ? undefined : 3} style={{ fontSize: 15, lineHeight: 22 }}>
                {franchise.overview}
              </ThemedText>
            </Pressable>
          ) : null}

          <View style={styles.progressCard}>
            <View style={styles.progressRow}>
              <ThemedText style={{ fontFamily: fonts.sansMedium }}>
                {watched === total && total ? "All caught up" : "Your progress"}
              </ThemedText>
              <ThemedText variant="muted">
                {watched} / {total} watched
              </ThemedText>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${(watched / Math.max(total, 1)) * 100}%` }]} />
            </View>
            {nextUp ? (
              <PressableScale scaleTo={0.98} onPress={() => open(nextUp)} style={styles.nextUp}>
                {nextUp.poster_path ? (
                  <Image source={{ uri: IMG(nextUp.poster_path, "w185") ?? "" }} style={styles.nextPoster} contentFit="cover" />
                ) : null}
                <View style={{ flex: 1 }}>
                  <ThemedText variant="eyebrow">Watch next</ThemedText>
                  <ThemedText numberOfLines={1} style={{ fontSize: 16, fontFamily: fonts.sansBold }}>
                    {nextUp.title ?? nextUp.name}
                  </ThemedText>
                  <ThemedText variant="muted" style={{ fontSize: 13 }}>
                    {yearOf(nextUp) ?? ""}
                  </ThemedText>
                </View>
                <View style={styles.playCircle}>
                  <Play size={16} color={colors.primaryForeground} fill={colors.primaryForeground} />
                </View>
              </PressableScale>
            ) : null}
          </View>

          <View style={{ paddingHorizontal: spacing[4], marginTop: spacing[5], marginBottom: spacing[4] }}>
            <SegmentedTabs
              value={order}
              onChange={setOrder}
              options={[
                { value: "release", label: "Release order" },
                { value: "rating", label: "Top rated" },
              ]}
            />
          </View>
        </View>
      }
      renderItem={({ item, index }) => (
        <MediaCard item={item} kind={item.media_type === "tv" ? "tv" : "movie"} index={index % 18} width={cardWidth} />
      )}
    />
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  hero: { minHeight: 230, justifyContent: "flex-end", paddingBottom: spacing[3] },
  heroContent: { paddingHorizontal: spacing[4], paddingTop: spacing[16] },
  title: { fontSize: 30, lineHeight: 36, fontFamily: fonts.sansBold },
  progressCard: {
    marginHorizontal: spacing[4],
    marginTop: spacing[5],
    padding: spacing[4],
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    gap: spacing[2.5],
  },
  progressRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.surface2, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.primary },
  nextUp: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    marginTop: spacing[1.5],
    padding: spacing[2.5],
    borderRadius: radius.lg,
    backgroundColor: colors.card,
  },
  nextPoster: { width: 40, height: 60, borderRadius: radius.sm },
  playCircle: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
});
