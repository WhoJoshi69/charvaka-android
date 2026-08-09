import { useState } from "react";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { Bookmark, Info } from "lucide-react-native";

import { MediaRow } from "@/components/media-row";
import { TrackerMenu } from "@/components/tracker-menu";
import { Button } from "@/components/ui/button";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ThemedText } from "@/components/ui/themed-text";
import { Shimmer } from "@/components/shimmer";
import { colors, spacing } from "@/constants/theme";
import { IMG, dateOf, feeds, kindOf, titleOf, type TmdbItem } from "@/lib/tmdb";
import { rowFromItem } from "@/lib/tracker";

function Hero({ item }: { item: TmdbItem }) {
  const router = useRouter();
  const kind = kindOf(item);
  const backdrop = IMG(item.backdrop_path, "original");

  return (
    <View style={styles.hero}>
      {backdrop ? <Image source={{ uri: backdrop }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      <LinearGradient colors={["transparent", "rgba(4,4,5,0.75)", colors.background]} style={StyleSheet.absoluteFill} />

      <View style={styles.heroContent}>
        <ThemedText variant="eyebrow">Trending now</ThemedText>
        <ThemedText variant="display" style={styles.heroTitle} numberOfLines={2}>
          {titleOf(item)}
        </ThemedText>
        <View style={styles.heroMetaRow}>
          <ThemedText style={{ fontFamily: "Sora_600SemiBold" }}>★ {item.vote_average?.toFixed(1)}</ThemedText>
          <ThemedText variant="muted">{dateOf(item).slice(0, 4)}</ThemedText>
          <ThemedText variant="muted">{kind === "movie" ? "Movie" : "TV series"}</ThemedText>
        </View>
        {item.overview ? (
          <ThemedText variant="muted" numberOfLines={3} style={{ marginTop: spacing[2] }}>
            {item.overview}
          </ThemedText>
        ) : null}
        <View style={styles.heroActions}>
          <Button rounded onPress={() => router.push(kind === "movie" ? `/movie/${item.id}` : `/tv/${item.id}`)}>
            <View style={styles.buttonContent}>
              <Info size={16} color={colors.primaryForeground} />
              <ThemedText style={{ color: colors.primaryForeground, fontFamily: "Sora_600SemiBold" }}>
                View details
              </ThemedText>
            </View>
          </Button>
          <TrackerMenu
            tmdbId={item.id}
            mediaType={kind === "movie" ? "movie" : "show"}
            makeRow={(list) => rowFromItem(item, kind, list)}
            trigger={
              <Button variant="secondary" rounded>
                <View style={styles.buttonContent}>
                  <Bookmark size={16} color={colors.foreground} />
                  <ThemedText style={{ fontFamily: "Sora_600SemiBold" }}>Track</ThemedText>
                </View>
              </Button>
            }
          />
        </View>
      </View>
    </View>
  );
}

function MoviesDiscover() {
  const trending = useQuery({ queryKey: ["feed", "trending"], queryFn: feeds.trending, staleTime: 6e5 });
  const popular = useQuery({ queryKey: ["feed", "popularMovies"], queryFn: feeds.popularMovies, staleTime: 6e5 });
  const theatres = useQuery({ queryKey: ["feed", "inTheatres"], queryFn: feeds.inTheatres, staleTime: 6e5 });
  const soon = useQuery({ queryKey: ["feed", "comingSoon"], queryFn: feeds.comingSoon, staleTime: 6e5 });
  const topRated = useQuery({ queryKey: ["feed", "topRatedMovies"], queryFn: feeds.topRatedMovies, staleTime: 6e5 });

  const hero = trending.data?.results?.find((i) => i.backdrop_path);

  return (
    <>
      {hero ? <Hero item={hero} /> : <Shimmer style={styles.hero} />}
      <MediaRow eyebrow="This week" title="Trending" items={trending.data?.results} isLoading={trending.isLoading} />
      <MediaRow eyebrow="Now showing" title="In theatres" kind="movie" items={theatres.data?.results} isLoading={theatres.isLoading} />
      <MediaRow eyebrow="Everyone's watching" title="Popular movies" kind="movie" items={popular.data?.results} isLoading={popular.isLoading} />
      <MediaRow eyebrow="On the horizon" title="Coming soon" kind="movie" items={soon.data?.results} isLoading={soon.isLoading} />
      <MediaRow eyebrow="All time" title="Top rated movies" kind="movie" items={topRated.data?.results} isLoading={topRated.isLoading} />
    </>
  );
}

function TvDiscover() {
  const popular = useQuery({ queryKey: ["feed", "popularTv"], queryFn: feeds.popularTv, staleTime: 6e5 });
  const onAir = useQuery({ queryKey: ["feed", "onTheAir"], queryFn: feeds.onTheAir, staleTime: 6e5 });
  const today = useQuery({ queryKey: ["feed", "airingToday"], queryFn: feeds.airingToday, staleTime: 6e5 });
  const top = useQuery({ queryKey: ["feed", "topRatedTv"], queryFn: feeds.topRatedTv, staleTime: 6e5 });

  return (
    <View style={{ paddingTop: spacing[4] }}>
      <MediaRow title="Popular" kind="tv" items={popular.data?.results} isLoading={popular.isLoading} />
      <MediaRow title="On the air" kind="tv" items={onAir.data?.results} isLoading={onAir.isLoading} />
      <MediaRow title="Airing today" kind="tv" items={today.data?.results} isLoading={today.isLoading} />
      <MediaRow title="Top rated" kind="tv" items={top.data?.results} isLoading={top.isLoading} />
    </View>
  );
}

export default function DiscoverScreen() {
  const [mode, setMode] = useState<"movies" | "tv">("movies");

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ paddingBottom: spacing[10] }}>
        <View style={styles.segmentWrap}>
          <SegmentedTabs
            value={mode}
            onChange={setMode}
            options={[
              { value: "movies", label: "Movies" },
              { value: "tv", label: "TV" },
            ]}
          />
        </View>
        {mode === "movies" ? <MoviesDiscover /> : <TvDiscover />}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  segmentWrap: { paddingHorizontal: spacing[4], paddingBottom: spacing[3] },
  hero: { height: 420, width: "100%" },
  heroContent: { position: "absolute", bottom: 0, left: 0, right: 0, padding: spacing[4], gap: spacing[2] },
  heroTitle: { fontSize: 34, lineHeight: 34 },
  heroMetaRow: { flexDirection: "row", gap: spacing[3], alignItems: "center" },
  heroActions: { flexDirection: "row", gap: spacing[3], marginTop: spacing[3] },
  buttonContent: { flexDirection: "row", alignItems: "center", gap: spacing[2] },
});
