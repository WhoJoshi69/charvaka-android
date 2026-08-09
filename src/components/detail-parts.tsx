import { useRouter } from "expo-router";
import { FlatList, Pressable, StyleSheet, View, type ImageSourcePropType } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { ChevronLeft, Heart } from "lucide-react-native";

import { RatingRing } from "@/components/rating-ring";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, radius, spacing } from "@/constants/theme";
import { IMG } from "@/lib/tmdb";
import { useFavoriteActorActions, useFavoriteActors } from "@/lib/favorites";

export function PersonFavoriteButton({
  personId,
  personName,
  profilePath,
  style,
}: {
  personId: number;
  personName: string;
  profilePath: string | null | undefined;
  style?: object;
}) {
  const { isFavorite } = useFavoriteActors();
  const { add, remove } = useFavoriteActorActions();
  const favorited = isFavorite(personId);
  const busy = add.isPending || remove.isPending;

  return (
    <Pressable
      disabled={busy}
      onPress={() => {
        if (favorited) remove.mutate(personId);
        else add.mutate({ actor_id: personId, actor_name: personName, actor_image: profilePath ?? null });
      }}
      style={[styles.favButton, style]}
    >
      <Heart size={14} color={favorited ? colors.primary : colors.foreground} fill={favorited ? colors.primary : "transparent"} />
    </Pressable>
  );
}

export function DetailHero({
  title,
  logo,
  tagline,
  backdrop,
  poster,
  facts,
  genres,
  vote,
  overview,
  actions,
  extra,
}: {
  title: string;
  logo?: string | null;
  tagline?: string | null;
  backdrop?: string | null;
  poster?: string | null;
  facts: (React.ReactNode | null)[];
  genres?: { id: number; name: string }[];
  vote?: number | null;
  overview?: string;
  actions?: React.ReactNode;
  extra?: React.ReactNode;
}) {
  const backdropUri = IMG(backdrop, "original");
  const posterUri = IMG(poster, "w500");

  return (
    <View>
      {backdropUri ? (
        <View style={styles.backdropWrap}>
          <Image source={{ uri: backdropUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
          <LinearGradient
            colors={["transparent", "rgba(4,4,5,0.85)", colors.background]}
            style={StyleSheet.absoluteFill}
          />
        </View>
      ) : null}

      <View style={styles.body}>
        <View style={styles.posterWrap}>
          {posterUri ? (
            <Image source={{ uri: posterUri }} style={styles.poster} contentFit="cover" />
          ) : (
            <View style={[styles.poster, { backgroundColor: colors.surface }]} />
          )}
        </View>

        <View style={styles.info}>
          {logo ? (
            <Image source={{ uri: logo }} style={styles.logo} contentFit="contain" />
          ) : (
            <ThemedText variant="display" style={styles.titleText}>
              {title}
            </ThemedText>
          )}
          {tagline ? (
            <ThemedText style={{ color: colors.primary, fontStyle: "italic", marginTop: spacing[1] }}>
              {tagline}
            </ThemedText>
          ) : null}

          <View style={styles.factsRow}>
            {facts.filter(Boolean).map((f, i) => (
              <View key={i} style={styles.factItem}>
                {typeof f === "string" ? <ThemedText variant="muted">{f}</ThemedText> : f}
              </View>
            ))}
          </View>

          {genres?.length ? (
            <View style={styles.genreRow}>
              {genres.map((g) => (
                <View key={g.id} style={styles.genreChip}>
                  <ThemedText style={{ fontSize: 12 }}>{g.name}</ThemedText>
                </View>
              ))}
            </View>
          ) : null}

          <View style={styles.ratingActionsRow}>
            <RatingRing value={vote ?? 0} size={52} />
          </View>
          {actions}

          {overview ? (
            <View style={{ marginTop: spacing[4] }}>
              <ThemedText variant="display" style={{ fontSize: 16 }}>
                Overview
              </ThemedText>
              <ThemedText variant="muted" style={{ marginTop: spacing[1], lineHeight: 20 }}>
                {overview}
              </ThemedText>
            </View>
          ) : null}

          {extra}
        </View>
      </View>
    </View>
  );
}

export function CastRow({
  cast,
}: {
  cast: { id: number; name: string; character?: string; profile_path: string | null }[];
}) {
  const router = useRouter();
  if (!cast.length) return null;

  return (
    <View style={styles.section}>
      <ThemedText variant="display" style={styles.sectionTitle}>
        Top billed cast
      </ThemedText>
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={cast.slice(0, 18)}
        keyExtractor={(p, i) => `${p.id}-${i}`}
        contentContainerStyle={{ paddingHorizontal: spacing[4], gap: spacing[3] }}
        renderItem={({ item: p }) => (
          <Pressable style={styles.castCard} onPress={() => router.push(`/person/${p.id}`)}>
            {p.profile_path ? (
              <Image source={{ uri: IMG(p.profile_path, "w185") ?? "" }} style={styles.castImage} contentFit="cover" />
            ) : (
              <View style={[styles.castImage, { alignItems: "center", justifyContent: "center" }]}>
                <ThemedText variant="muted" style={{ fontSize: 11 }}>
                  No photo
                </ThemedText>
              </View>
            )}
            <PersonFavoriteButton personId={p.id} personName={p.name} profilePath={p.profile_path} style={styles.castFav} />
            <View style={{ padding: spacing[2] }}>
              <ThemedText numberOfLines={1} style={{ fontSize: 13, fontFamily: "Sora_500Medium" }}>
                {p.name}
              </ThemedText>
              <ThemedText variant="muted" numberOfLines={1} style={{ fontSize: 11 }}>
                {p.character}
              </ThemedText>
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}

export function FactPanel({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  return (
    <View style={styles.factPanel}>
      {items.map((i) => (
        <View key={i.label} style={styles.factPanelItem}>
          <ThemedText variant="label">{i.label}</ThemedText>
          <View style={{ marginTop: spacing[1] }}>
            {typeof i.value === "string" ? (
              <ThemedText style={{ fontFamily: "Sora_500Medium" }}>{i.value}</ThemedText>
            ) : (
              i.value
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

export function BackLink({ label }: { label: string }) {
  const router = useRouter();
  return (
    <Pressable onPress={() => router.back()} style={styles.backLink}>
      <ChevronLeft size={16} color={colors.mutedForeground} />
      <ThemedText variant="muted">{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdropWrap: { height: 260, width: "100%" },
  body: {
    paddingHorizontal: spacing[4],
    marginTop: -80,
    flexDirection: "row",
    gap: spacing[4],
  },
  posterWrap: { width: 110 },
  poster: {
    width: 110,
    height: 165,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
  },
  info: { flex: 1, minWidth: 0 },
  titleText: { fontSize: 26, lineHeight: 28 },
  logo: { height: 56, width: "100%" },
  factsRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing[2], marginTop: spacing[3] },
  factItem: { flexDirection: "row" },
  genreRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing[2], marginTop: spacing[3] },
  genreChip: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: radius.full,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[1],
  },
  ratingActionsRow: { marginTop: spacing[4] },
  section: { paddingVertical: spacing[5] },
  sectionTitle: { fontSize: 20, marginBottom: spacing[3], paddingHorizontal: spacing[4] },
  castCard: {
    width: 120,
    borderRadius: radius.lg,
    overflow: "hidden",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  castImage: { width: "100%", aspectRatio: 2 / 3, backgroundColor: colors.surface2 },
  castFav: { position: "absolute", right: spacing[2], top: spacing[2] },
  factPanel: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing[4],
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
    padding: spacing[4],
    marginHorizontal: spacing[4],
  },
  factPanelItem: { minWidth: "40%" },
  backLink: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing[4], paddingVertical: spacing[2] },
  favButton: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(4,4,5,0.8)",
  },
});
