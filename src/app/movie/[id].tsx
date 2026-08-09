import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, FlatList, Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Bookmark, Check, ExternalLink, Play } from "lucide-react-native";
import { useRouter } from "expo-router";

import { MediaCard } from "@/components/media-card";
import { CastRow, DetailHero, FactPanel } from "@/components/detail-parts";
import { StatusBadges, TrackerMenu } from "@/components/tracker-menu";
import { Button } from "@/components/ui/button";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, spacing, radius } from "@/constants/theme";
import { getMovie, IMG, pickLogo, runtimeLabel } from "@/lib/tmdb";
import { WATCHED, WATCHLIST, rowFromItem, useTracker, useTrackerActions } from "@/lib/tracker";

export default function MoviePage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const movieId = Number(id);
  const { data: movie, isLoading } = useQuery({
    queryKey: ["detail", "movie", movieId],
    queryFn: () => getMovie(movieId),
    enabled: Number.isFinite(movieId),
  });

  const { status } = useTracker();
  const { add, remove } = useTrackerActions();

  if (isLoading || !movie) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const s = status(movie.id, "movie");
  const director = movie.credits?.crew?.find((c) => c.job === "Director");
  const trailer = movie.videos?.results?.find((v) => v.site === "YouTube" && v.type === "Trailer");
  const makeRow = (list: string) => rowFromItem(movie, "movie", list);
  const logo = IMG(pickLogo(movie.images)?.file_path, "w500");

  const toggle = (list: string, active: boolean) =>
    active
      ? remove.mutate({ listName: list, tmdbId: movie.id, mediaType: "movie" })
      : add.mutate(makeRow(list));

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ paddingBottom: spacing[10] }}>
      <DetailHero
        title={movie.title ?? "Movie"}
        logo={logo}
        tagline={movie.tagline}
        backdrop={movie.backdrop_path}
        poster={movie.poster_path}
        vote={movie.vote_average}
        genres={movie.genres}
        overview={movie.overview}
        facts={[
          movie.release_date ?? null,
          runtimeLabel(movie.runtime),
          director ? (
            <Pressable key="director" onPress={() => router.push(`/person/${director.id}`)}>
              <ThemedText variant="muted">
                Directed by <ThemedText style={{ color: colors.foreground }}>{director.name}</ThemedText>
              </ThemedText>
            </Pressable>
          ) : null,
          movie.status ?? null,
        ]}
        actions={
          <View style={styles.actionsRow}>
            <Button variant={s.watched ? "default" : "secondary"} rounded size="sm" onPress={() => toggle(WATCHED, s.watched)}>
              <View style={styles.buttonContent}>
                <Check size={14} color={s.watched ? colors.primaryForeground : colors.foreground} />
                <ThemedText style={{ fontSize: 13, fontFamily: "Sora_600SemiBold", color: s.watched ? colors.primaryForeground : colors.foreground }}>
                  {s.watched ? "Watched" : "Mark watched"}
                </ThemedText>
              </View>
            </Button>
            <Button variant={s.watchlist ? "default" : "secondary"} rounded size="sm" onPress={() => toggle(WATCHLIST, s.watchlist)}>
              <View style={styles.buttonContent}>
                <Bookmark size={14} color={s.watchlist ? colors.primaryForeground : colors.foreground} />
                <ThemedText style={{ fontSize: 13, fontFamily: "Sora_600SemiBold", color: s.watchlist ? colors.primaryForeground : colors.foreground }}>
                  {s.watchlist ? "In watchlist" : "Watchlist"}
                </ThemedText>
              </View>
            </Button>
            <TrackerMenu
              tmdbId={movie.id}
              mediaType="movie"
              makeRow={makeRow}
              trigger={
                <Button variant="secondary" rounded size="sm">
                  Add to list
                </Button>
              }
            />
            {trailer ? (
              <Button variant="ghost" rounded size="sm" onPress={() => Linking.openURL(`https://youtube.com/watch?v=${trailer.key}`)}>
                <View style={styles.buttonContent}>
                  <Play size={14} color={colors.foreground} />
                  <ThemedText style={{ fontSize: 13, fontFamily: "Sora_600SemiBold" }}>Trailer</ThemedText>
                </View>
              </Button>
            ) : null}
          </View>
        }
        extra={
          <View style={{ marginTop: spacing[3] }}>
            <StatusBadges status={s} />
          </View>
        }
      />

      <View style={{ marginTop: spacing[5] }}>
        <FactPanel
          items={[
            { label: "Status", value: movie.status ?? "—" },
            { label: "Budget", value: movie.budget ? `$${movie.budget.toLocaleString()}` : "—" },
            { label: "Revenue", value: movie.revenue ? `$${movie.revenue.toLocaleString()}` : "—" },
            {
              label: "Links",
              value: movie.imdb_id ? (
                <Pressable
                  style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
                  onPress={() => Linking.openURL(`https://www.imdb.com/title/${movie.imdb_id}`)}
                >
                  <ThemedText style={{ color: colors.primary }}>IMDb</ThemedText>
                  <ExternalLink size={12} color={colors.primary} />
                </Pressable>
              ) : (
                "—"
              ),
            },
          ]}
        />
      </View>

      {movie.belongs_to_collection ? (
        <Pressable
          style={styles.collectionBanner}
          onPress={() => router.push(`/collection/${movie.belongs_to_collection!.id}`)}
        >
          {movie.belongs_to_collection.backdrop_path ? (
            <Image
              source={{ uri: IMG(movie.belongs_to_collection.backdrop_path, "w1280") ?? "" }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
            />
          ) : null}
          <LinearGradient colors={["rgba(4,4,5,0.4)", colors.background]} style={StyleSheet.absoluteFill} />
          <View style={styles.collectionBannerContent}>
            {movie.belongs_to_collection.poster_path ? (
              <Image
                source={{ uri: IMG(movie.belongs_to_collection.poster_path, "w185") ?? "" }}
                style={styles.collectionPoster}
                contentFit="cover"
              />
            ) : null}
            <View style={{ flex: 1 }}>
              <ThemedText variant="label">Part of the collection</ThemedText>
              <ThemedText variant="display" style={{ fontSize: 18, marginTop: 2 }}>
                {movie.belongs_to_collection.name}
              </ThemedText>
            </View>
          </View>
        </Pressable>
      ) : null}

      <CastRow cast={movie.credits?.cast ?? []} />

      {movie.recommendations?.results?.length ? (
        <View style={{ paddingTop: spacing[3] }}>
          <ThemedText variant="display" style={{ fontSize: 20, paddingHorizontal: spacing[4], marginBottom: spacing[3] }}>
            More like this
          </ThemedText>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={movie.recommendations.results.slice(0, 14)}
            keyExtractor={(r) => String(r.id)}
            contentContainerStyle={{ paddingHorizontal: spacing[4], gap: spacing[4] }}
            renderItem={({ item, index }) => <MediaCard item={item} index={index} />}
          />
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  actionsRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing[2] },
  buttonContent: { flexDirection: "row", alignItems: "center", gap: 6 },
  collectionBanner: {
    marginHorizontal: spacing[4],
    marginTop: spacing[5],
    borderRadius: radius.xl,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
  },
  collectionBannerContent: { flexDirection: "row", alignItems: "center", gap: spacing[3], padding: spacing[4] },
  collectionPoster: { width: 56, height: 84, borderRadius: radius.md },
});
