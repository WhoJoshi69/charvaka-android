import { memo, useState } from "react";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { Plus } from "lucide-react-native";
import Animated from "react-native-reanimated";

import { Shimmer } from "@/components/shimmer";
import { PressableScale } from "@/components/ui/pressable-scale";
import { StatusBadges, TrackerMenu } from "@/components/tracker-menu";
import { ThemedText } from "@/components/ui/themed-text";
import { useRiseIn } from "@/hooks/use-rise-in";
import { colors, radius, spacing } from "@/constants/theme";
import { IMG, kindOf, titleOf, yearOf, type MediaKind, type TmdbItem } from "@/lib/tmdb";
import { rowFromItem, useItemStatus } from "@/lib/tracker";

const CARD_WIDTH = 120;

/** Memoised: rows and grids re-render far more often than any one poster changes. */
export const MediaCard = memo(function MediaCard({
  item,
  kind: kindProp,
  index = 0,
  width = CARD_WIDTH,
  subtitle,
}: {
  item: TmdbItem;
  kind?: MediaKind;
  index?: number;
  width?: number;
  /** Replaces the default "year • type" line, e.g. with who the title is from. */
  subtitle?: string;
}) {
  const router = useRouter();
  const kind = kindProp ?? kindOf(item);
  const s = useItemStatus(item.id, kind === "movie" ? "movie" : "show");
  // w342 is already sharper than a grid card needs; w500 only for the large ones.
  const poster = IMG(item.poster_path, width > 180 ? "w500" : "w342");
  const year = yearOf(item);
  const riseStyle = useRiseIn(index);
  const [menuOpen, setMenuOpen] = useState(false);

  const goToDetail = () => router.push(kind === "movie" ? `/movie/${item.id}` : `/tv/${item.id}`);

  return (
    <Animated.View style={[{ width }, riseStyle]}>
      <PressableScale onPress={goToDetail} onLongPress={() => setMenuOpen(true)} delayLongPress={350} scaleTo={0.95}>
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
              <ThemedText style={styles.ratingText}>{item.vote_average.toFixed(1)}</ThemedText>
            </View>
          ) : null}

          <TrackerMenu
            tmdbId={item.id}
            mediaType={kind === "movie" ? "movie" : "show"}
            makeRow={(list) => rowFromItem(item, kind, list)}
            title={titleOf(item)}
            open={menuOpen}
            onOpenChange={setMenuOpen}
            trigger={
              <View style={styles.menuTrigger}>
                <Plus size={20} color={colors.foreground} strokeWidth={2.2} />
              </View>
            }
          />
        </View>

        <View style={styles.meta}>
          <ThemedText numberOfLines={1} style={styles.title}>
            {titleOf(item)}
          </ThemedText>
          <ThemedText variant="muted" numberOfLines={1} style={styles.sub}>
            {subtitle ?? `${year ?? "TBA"} • ${kind === "movie" ? "Movie" : "TV"}`}
          </ThemedText>
        </View>
      </PressableScale>
    </Animated.View>
  );
});

export function PersonCard({ item, index = 0, width = CARD_WIDTH }: { item: TmdbItem; index?: number; width?: number }) {
  const router = useRouter();
  const photo = IMG(item.profile_path, "w342");
  const riseStyle = useRiseIn(index);

  return (
    <Animated.View style={[{ width }, riseStyle]}>
      <PressableScale onPress={() => router.push(`/person/${item.id}`)} scaleTo={0.95}>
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
          <ThemedText variant="muted" numberOfLines={1} style={styles.sub}>
            {item.known_for_department ?? "Person"}
          </ThemedText>
        </View>
      </PressableScale>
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
    backgroundColor: colors.card,
  },
  noPoster: { alignItems: "center", justifyContent: "center" },
  topLeft: { position: "absolute", left: spacing[2], top: spacing[2] },
  ratingBadge: {
    position: "absolute",
    right: spacing[2],
    top: spacing[2],
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(21,25,31,0.72)",
    borderRadius: radius.md,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  ratingText: { fontSize: 13, fontFamily: "Roboto_500Medium" },
  menuTrigger: {
    position: "absolute",
    right: spacing[2],
    bottom: spacing[2],
    width: 34,
    height: 34,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(21,25,31,0.55)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
  },
  meta: { marginTop: spacing[2], paddingHorizontal: 2, gap: 2 },
  title: { fontSize: 15, fontFamily: "Roboto_400Regular" },
  sub: { fontSize: 13 },
});
