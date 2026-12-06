import { useRouter } from "expo-router";
import { useQueries } from "@tanstack/react-query";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { Heart } from "lucide-react-native";

import { PressableScale } from "@/components/ui/pressable-scale";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import type { PopularList } from "@/lib/letterboxd";
import { IMG } from "@/lib/tmdb";
import { matchQuery } from "@/lib/tmdb-match";

const P_W = 54;
const P_H = 81;

/** Popular-list card: fanned posters of the first few titles, then name, author and counts. */
export function LetterboxdListCard({ list }: { list: PopularList }) {
  const router = useRouter();
  const posters = useQueries({
    queries: list.preview.slice(0, 4).map((name) => matchQuery(name, null)),
  }).map((q) => IMG(q.data?.poster_path, "w185"));

  return (
    <PressableScale
      scaleTo={0.98}
      style={styles.card}
      onPress={() =>
        router.push({ pathname: "/letterboxd/[owner]/[slug]", params: { owner: list.owner, slug: list.slug } })
      }
    >
      <View style={[styles.fan, { width: P_W + 3 * (P_W * 0.45) }]}>
        {posters.map((uri, i) => (
          <View key={i} style={[styles.poster, { left: i * P_W * 0.45, zIndex: 10 - i }]}>
            {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} /> : null}
          </View>
        ))}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <ThemedText numberOfLines={2} style={styles.title}>
          {list.title}
        </ThemedText>
        <ThemedText variant="muted" numberOfLines={1} style={styles.meta}>
          by {list.ownerName}
        </ThemedText>
        <View style={styles.stats}>
          {list.films ? (
            <ThemedText variant="muted" style={styles.meta}>
              {list.films}
            </ThemedText>
          ) : null}
          {list.likes ? (
            <View style={styles.likes}>
              <Heart size={12} color={colors.mutedForeground} fill={colors.mutedForeground} />
              <ThemedText variant="muted" style={styles.meta}>
                {list.likes}
              </ThemedText>
            </View>
          ) : null}
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[4],
    padding: spacing[3],
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
  },
  fan: { height: P_H },
  poster: {
    position: "absolute",
    width: P_W,
    height: P_H,
    borderRadius: radius.sm,
    overflow: "hidden",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.background,
  },
  title: { fontSize: 15, lineHeight: 20, fontFamily: fonts.sansBold },
  meta: { fontSize: 13 },
  stats: { flexDirection: "row", alignItems: "center", gap: spacing[3], marginTop: 2 },
  likes: { flexDirection: "row", alignItems: "center", gap: 4 },
});
