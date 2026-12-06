import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, FlatList, Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { format, parseISO } from "date-fns";
import { Calendar, CheckCheck, ExternalLink, List as ListIcon, ThumbsDown } from "lucide-react-native";
import { useRouter } from "expo-router";

import { MediaCard } from "@/components/media-card";
import { ProductionRow } from "@/components/studio-logo";
import { AiPicksButton } from "@/components/ai-picks-button";
import { CastRow, DetailActionBar, DetailHero, FactPanel, StatusPills } from "@/components/detail-parts";
import { TrackerMenu } from "@/components/tracker-menu";
import { SectionHeader } from "@/components/ui/section-header";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, spacing, radius } from "@/constants/theme";
import { getMovie, IMG, pickLogo, runtimeLabel } from "@/lib/tmdb";
import { DISLIKED_TRAILER, WATCHED, WATCHLIST, rowFromItem, useTracker, useTrackerActions } from "@/lib/tracker";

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
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ paddingBottom: spacing[12] }}>
      <DetailHero
        title={movie.title ?? "Movie"}
        logo={logo}
        tagline={movie.tagline}
        backdrop={movie.backdrop_path}
        poster={movie.poster_path}
        vote={movie.vote_average}
        genres={movie.genres}
        overview={movie.overview}
        facts={[movie.release_date?.slice(0, 4) ?? null, runtimeLabel(movie.runtime), movie.status ?? null]}
        actions={
          <DetailActionBar
            watched={s.watched}
            watchlist={s.watchlist}
            inLists={s.lists.length > 0}
            onToggleWatched={() => toggle(WATCHED, s.watched)}
            onToggleWatchlist={() => toggle(WATCHLIST, s.watchlist)}
            dislikedTrailer={s.dislikedTrailer}
            onToggleDislikedTrailer={() => toggle(DISLIKED_TRAILER, s.dislikedTrailer)}
            renderListTrigger={(button) => (
              <TrackerMenu tmdbId={movie.id} mediaType="movie" makeRow={makeRow} trigger={button} />
            )}
            onTrailer={trailer ? () => Linking.openURL(`https://youtube.com/watch?v=${trailer.key}`) : undefined}
          />
        }
        extra={
          <StatusPills
            items={[
              ...(s.watched ? [{ icon: <CheckCheck size={14} color={colors.mutedForeground} />, label: "Watched" }] : []),
              ...(movie.release_date
                ? [{ icon: <Calendar size={13} color={colors.mutedForeground} />, label: format(parseISO(movie.release_date), "MMM d, yyyy") }]
                : []),
              ...(s.dislikedTrailer
                ? [{ icon: <ThumbsDown size={13} color={colors.destructive} />, label: "Didn't like the trailer" }]
                : []),
              ...s.lists.map((l) => ({ icon: <ListIcon size={13} color={colors.mutedForeground} />, label: l.charAt(0).toUpperCase() + l.slice(1) })),
            ]}
          />
        }
      />

      <View style={{ marginTop: spacing[6] }}>
        <SectionHeader title="Details" size="md" />
        <FactPanel
          items={[
            {
              label: "Director",
              value: director ? (
                <Pressable onPress={() => router.push(`/person/${director.id}`)}>
                  <ThemedText style={{ color: colors.primary, fontFamily: fonts.sansMedium }}>{director.name}</ThemedText>
                </Pressable>
              ) : (
                "—"
              ),
            },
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
          <LinearGradient
            colors={["rgba(21,25,31,0.55)", "rgba(21,25,31,0.92)"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.collectionBannerContent}>
            {movie.belongs_to_collection.poster_path ? (
              <Image
                source={{ uri: IMG(movie.belongs_to_collection.poster_path, "w185") ?? "" }}
                style={styles.collectionPoster}
                contentFit="cover"
              />
            ) : null}
            <View style={{ flex: 1 }}>
              <ThemedText variant="eyebrow">Part of the collection</ThemedText>
              <ThemedText style={{ fontSize: 18, fontFamily: fonts.sansBold, marginTop: 2 }}>
                {movie.belongs_to_collection.name}
              </ThemedText>
            </View>
          </View>
        </Pressable>
      ) : null}

      <CastRow cast={movie.credits?.cast ?? []} onSeeAll={() => router.push(`/credits/movie/${movie.id}`)} />
      <ProductionRow companies={movie.production_companies} />

      <View style={{ paddingTop: spacing[6] }}>
        <SectionHeader title="More like this" size="md" right={<AiPicksButton item={movie} kind="movie" />} />
      </View>
      {movie.recommendations?.results?.length ? (
        <View>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={movie.recommendations.results.slice(0, 14)}
            keyExtractor={(r) => String(r.id)}
            contentContainerStyle={{ paddingHorizontal: spacing[4], gap: spacing[3] }}
            renderItem={({ item, index }) => <MediaCard item={item} index={index} />}
          />
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  collectionBanner: {
    marginHorizontal: spacing[4],
    marginTop: spacing[5],
    borderRadius: radius.xl,
    overflow: "hidden",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: "rgba(251,138,44,0.45)",
  },
  collectionBannerContent: { flexDirection: "row", alignItems: "center", gap: spacing[3], padding: spacing[4] },
  collectionPoster: { width: 56, height: 84, borderRadius: radius.md },
});
