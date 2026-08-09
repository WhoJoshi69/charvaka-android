import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { MoreVertical, Play, Star } from "lucide-react-native";
import Animated from "react-native-reanimated";

import { Shimmer } from "@/components/shimmer";
import { StatusBadges, TrackerMenu } from "@/components/tracker-menu";
import { ThemedText } from "@/components/ui/themed-text";
import { useRiseIn } from "@/hooks/use-rise-in";
import { colors, radius, spacing } from "@/constants/theme";
import { IMG, kindOf, titleOf, yearOf, type MediaKind, type TmdbItem } from "@/lib/tmdb";
import { rowFromItem, useTracker } from "@/lib/tracker";

const CARD_WIDTH = 150;

export function MediaCard({
  item,
  kind: kindProp,
  index = 0,
  width = CARD_WIDTH,
}: {
  item: TmdbItem;
  kind?: MediaKind;
  index?: number;
  width?: number;
}) {
  const router = useRouter();
  const kind = kindProp ?? kindOf(item);
  const { status } = useTracker();
  const s = status(item.id, kind === "movie" ? "movie" : "show");
  const poster = IMG(item.poster_path, "w500");
  const year = yearOf(item);
  const riseStyle = useRiseIn(index);

  const goToDetail = () => router.push(kind === "movie" ? `/movie/${item.id}` : `/tv/${item.id}`);

  return (
    <Animated.View style={[{ width }, riseStyle]}>
      <Pressable onPress={goToDetail}>
        <View style={[styles.poster, { width, height: width * 1.5 }]}>
          {poster ? (
            <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
          ) : (
            <View style={[StyleSheet.absoluteFill, styles.noPoster]}>
              <ThemedText variant="muted">No poster</ThemedText>
            </View>
          )}

          <View style={styles.topLeft}>
            <StatusBadges status={s} size="sm" />
          </View>

          {item.vote_average ? (
            <View style={styles.ratingBadge}>
              <Star size={11} color={colors.primary} fill={colors.primary} />
              <ThemedText style={styles.ratingText}>{item.vote_average.toFixed(1)}</ThemedText>
            </View>
          ) : null}

          <TrackerMenu
            tmdbId={item.id}
            mediaType={kind === "movie" ? "movie" : "show"}
            makeRow={(list) => rowFromItem(item, kind, list)}
            trigger={
              <View style={styles.menuTrigger}>
                <MoreVertical size={16} color={colors.foreground} />
              </View>
            }
          />
        </View>

        <View style={styles.meta}>
          <ThemedText numberOfLines={1} style={styles.title}>
            {titleOf(item)}
          </ThemedText>
          <ThemedText variant="muted" numberOfLines={1}>
            {year ?? "TBA"} · {kind === "movie" ? "Movie" : "TV"}
          </ThemedText>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export function PersonCard({ item, index = 0, width = CARD_WIDTH }: { item: TmdbItem; index?: number; width?: number }) {
  const router = useRouter();
  const photo = IMG(item.profile_path, "w342");
  const riseStyle = useRiseIn(index);

  return (
    <Animated.View style={[{ width }, riseStyle]}>
      <Pressable onPress={() => router.push(`/person/${item.id}`)}>
        <View style={[styles.poster, { width, height: width * 1.5 }]}>
          {photo ? (
            <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
          ) : (
            <View style={[StyleSheet.absoluteFill, styles.noPoster]}>
              <ThemedText variant="muted">No photo</ThemedText>
            </View>
          )}
        </View>
        <View style={styles.meta}>
          <ThemedText numberOfLines={1} style={styles.title}>
            {titleOf(item)}
          </ThemedText>
          <ThemedText variant="muted" numberOfLines={1}>
            {item.known_for_department ?? "Person"}
          </ThemedText>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export function MediaCardSkeleton({ width = CARD_WIDTH }: { width?: number }) {
  return (
    <View style={{ width }}>
      <Shimmer style={[styles.poster, { width, height: width * 1.5 }]} />
      <View style={{ marginTop: spacing[2.5], gap: spacing[1.5] }}>
        <Shimmer style={{ height: 14, width: "75%", borderRadius: radius.sm }} />
        <Shimmer style={{ height: 12, width: "50%", borderRadius: radius.sm }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  poster: {
    borderRadius: radius.lg,
    overflow: "hidden",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  noPoster: { alignItems: "center", justifyContent: "center" },
  topLeft: { position: "absolute", left: spacing[2], top: spacing[2] },
  ratingBadge: {
    position: "absolute",
    right: spacing[2],
    top: spacing[2],
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "rgba(4,4,5,0.8)",
    borderRadius: radius.full,
    paddingHorizontal: spacing[2],
    paddingVertical: 2,
  },
  ratingText: { fontSize: 11, fontFamily: "Sora_600SemiBold" },
  menuTrigger: {
    position: "absolute",
    right: spacing[2],
    bottom: spacing[2],
    width: 32,
    height: 32,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(4,4,5,0.85)",
    borderWidth: 1,
    borderColor: colors.border,
  },
  meta: { marginTop: spacing[2.5], paddingHorizontal: 2, gap: 2 },
  title: { fontSize: 13, fontFamily: "Sora_500Medium" },
});
