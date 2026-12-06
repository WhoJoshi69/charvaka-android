import { useRouter } from "expo-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { FlatList, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";

import { Shimmer } from "@/components/shimmer";
import { PressableScale } from "@/components/ui/pressable-scale";
import { SectionHeader } from "@/components/ui/section-header";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { getFeaturedFranchises, type Franchise, type FranchisePart } from "@/lib/franchises";
import { IMG } from "@/lib/tmdb";
import { useTracker } from "@/lib/tracker";

/** How many parts of a franchise the user has watched. */
export function useFranchiseProgress(parts: FranchisePart[]) {
  const { status } = useTracker();
  const watched = parts.filter((p) => status(p.id, p.media_type === "tv" ? "show" : "movie").watched).length;
  return { watched, total: parts.length };
}

export function useFeaturedFranchises() {
  return useInfiniteQuery({
    queryKey: ["franchises", "featured"],
    queryFn: ({ pageParam }) => getFeaturedFranchises(pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.total_pages ? last.page + 1 : undefined),
    staleTime: 24 * 60 * 60_000,
  });
}

export function FranchiseCard({ franchise, width }: { franchise: Franchise; width: number }) {
  const router = useRouter();
  const { watched, total } = useFranchiseProgress(franchise.parts);
  const backdrop = IMG(franchise.backdrop_path, "w780");
  const height = width * 0.5625;

  return (
    <PressableScale scaleTo={0.97} onPress={() => router.push(`/franchises/${franchise.id}`)} style={{ width }}>
      <View style={[styles.art, { height }]}>
        {backdrop ? (
          <Image source={{ uri: backdrop }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
        ) : null}
        <LinearGradient colors={["transparent", "rgba(21,25,31,0.92)"]} style={StyleSheet.absoluteFill} />
        <View style={styles.caption}>
          <ThemedText numberOfLines={1} style={styles.name}>
            {franchise.name.replace(/ Collection$/, "")}
          </ThemedText>
          <ThemedText style={styles.meta}>
            {total} titles{watched ? ` • ${watched} watched` : ""}
          </ThemedText>
        </View>
        {watched ? (
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${(watched / Math.max(total, 1)) * 100}%` }]} />
          </View>
        ) : null}
      </View>
    </PressableScale>
  );
}

/** Home row of featured franchises, linking to the full list. */
export function FranchisesRow({ onSeeAll }: { onSeeAll: () => void }) {
  const { data, isLoading } = useFeaturedFranchises();
  const items = data?.pages[0]?.results.slice(0, 12) ?? [];
  if (!isLoading && !items.length) return null;
  const width = 280;
  return (
    <View style={styles.section}>
      <SectionHeader title="Franchises" onPress={onSeeAll} />
      {isLoading ? (
        <View style={{ flexDirection: "row", gap: spacing[3], paddingHorizontal: spacing[4] }}>
          {[0, 1].map((i) => (
            <Shimmer key={i} style={{ width, height: width * 0.5625, borderRadius: radius.xl }} />
          ))}
        </View>
      ) : (
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={items}
          keyExtractor={(f) => String(f.id)}
          contentContainerStyle={{ paddingHorizontal: spacing[4], gap: spacing[3] }}
          renderItem={({ item }) => <FranchiseCard franchise={item} width={width} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { paddingTop: spacing[5], paddingBottom: spacing[1] },
  art: { borderRadius: radius.xl, overflow: "hidden", backgroundColor: colors.card, justifyContent: "flex-end" },
  caption: { padding: spacing[3] },
  name: { fontSize: 18, lineHeight: 22, fontFamily: fonts.sansBold, color: "#fff" },
  meta: { fontSize: 13, color: "rgba(255,255,255,0.75)", marginTop: 2 },
  progressTrack: { height: 4, backgroundColor: "rgba(255,255,255,0.15)" },
  progressFill: { height: 4, backgroundColor: colors.primary },
});
