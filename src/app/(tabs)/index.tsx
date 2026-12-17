import { useMemo, useState } from "react";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { FlatList, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CalendarDays, Repeat, UserRound } from "lucide-react-native";

import { BackdropRow } from "@/components/backdrop-card";
import { MediaRow } from "@/components/media-row";
import { TrackerCard } from "@/components/tracker-grid";
import { FeaturedStudiosRow } from "@/components/studio-logo";
import { FranchisesRow } from "@/components/franchise-card";
import { CircleButton } from "@/components/ui/circle-button";
import { SectionHeader } from "@/components/ui/section-header";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { colors, spacing, TAB_BAR_CLEARANCE } from "@/constants/theme";
import { isReleased, useForYou } from "@/lib/for-you";
import { dateOf, feeds } from "@/lib/tmdb";
import { WATCHLIST, useTracker } from "@/lib/tracker";

const POSTER_WIDTH = 120;

/** The user's own watchlist, first on Home the way Moviebase leads with your shows. */
function WatchlistRow({ mode }: { mode: "movies" | "tv" }) {
  const router = useRouter();
  const { rows } = useTracker();
  const mine = useMemo(
    () =>
      rows
        .filter((r) => r.listName === WATCHLIST && (mode === "movies" ? r.mediaType === "movie" : r.mediaType === "show"))
        .slice(0, 15),
    [rows, mode],
  );
  if (!mine.length) return null;

  return (
    <View style={styles.section}>
      <SectionHeader title="Watchlist" onPress={() => router.push("/library")} />
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={mine}
        keyExtractor={(r) => `${r.mediaType}-${r.tmdbId}`}
        contentContainerStyle={{ paddingHorizontal: spacing[4], gap: spacing[3] }}
        renderItem={({ item }) => (
          <TrackerCard row={item} listName={WATCHLIST} width={POSTER_WIDTH} removable={false} />
        )}
      />
    </View>
  );
}

function MoviesHome() {
  const router = useRouter();
  const trending = useQuery({ queryKey: ["feed", "trending"], queryFn: feeds.trending, staleTime: 6e5 });
  const popular = useQuery({ queryKey: ["feed", "popularMovies"], queryFn: feeds.popularMovies, staleTime: 6e5 });
  const theatres = useQuery({ queryKey: ["feed", "inTheatres"], queryFn: feeds.inTheatres, staleTime: 6e5 });
  const soon = useQuery({ queryKey: ["feed", "comingSoon"], queryFn: feeds.comingSoon, staleTime: 6e5 });
  const topRated = useQuery({ queryKey: ["feed", "topRatedMovies"], queryFn: feeds.topRatedMovies, staleTime: 6e5 });

  return (
    <>
      <WatchlistRow mode="movies" />
      <ForYouRow mode="movies" />
      <MediaRow title="Trending" items={trending.data?.results} isLoading={trending.isLoading} />
      <BackdropRow
        title="Coming soon"
        kind="movie"
        items={soon.data?.results}
        isLoading={soon.isLoading}
        subtitleFor={(i) => (i.vote_average ? `★ ${i.vote_average.toFixed(1)} • Movie` : "Movie")}
      />
      <MediaRow title="In theatres" kind="movie" items={theatres.data?.results} isLoading={theatres.isLoading} />
      <MediaRow title="Popular movies" kind="movie" items={popular.data?.results} isLoading={popular.isLoading} />
      <MediaRow title="Top rated" kind="movie" items={topRated.data?.results} isLoading={topRated.isLoading} />
      <FranchisesRow onSeeAll={() => router.push("/franchises")} />
      <FeaturedStudiosRow kind="company" onSeeAll={() => router.push("/studios")} />
    </>
  );
}

function TvHome() {
  const router = useRouter();
  const popular = useQuery({ queryKey: ["feed", "popularTv"], queryFn: feeds.popularTv, staleTime: 6e5 });
  const onAir = useQuery({ queryKey: ["feed", "onTheAir"], queryFn: feeds.onTheAir, staleTime: 6e5 });
  const today = useQuery({ queryKey: ["feed", "airingToday"], queryFn: feeds.airingToday, staleTime: 6e5 });
  const top = useQuery({ queryKey: ["feed", "topRatedTv"], queryFn: feeds.topRatedTv, staleTime: 6e5 });

  return (
    <>
      <WatchlistRow mode="tv" />
      <ForYouRow mode="tv" />
      <BackdropRow
        title="Airing today"
        kind="tv"
        items={today.data?.results}
        isLoading={today.isLoading}
        badgeFor={() => "Today"}
        subtitleFor={(i) => (i.vote_average ? `★ ${i.vote_average.toFixed(1)} • TV series` : "TV series")}
      />
      <MediaRow title="Popular" kind="tv" items={popular.data?.results} isLoading={popular.isLoading} />
      <MediaRow title="On the air" kind="tv" items={onAir.data?.results} isLoading={onAir.isLoading} />
      <MediaRow title="Top rated" kind="tv" items={top.data?.results} isLoading={top.isLoading} />
      <FeaturedStudiosRow kind="network" onSeeAll={() => router.push("/studios")} />
    </>
  );
}

/** New titles from favourite people, newest released first; links to the full For you page. */
function ForYouRow({ mode }: { mode: "movies" | "tv" }) {
  const router = useRouter();
  const { items, hasFavourites, isLoading } = useForYou();
  const kind = mode === "movies" ? "movie" : "tv";
  const mine = useMemo(
    () =>
      items
        .filter((i) => i.kind === kind && isReleased(i))
        .sort((a, b) => dateOf(b).localeCompare(dateOf(a)))
        .slice(0, 20),
    [items, kind],
  );
  if (!hasFavourites || (!isLoading && !mine.length)) return null;
  return (
    <MediaRow
      title="For you"
      kind={kind}
      items={mine}
      isLoading={isLoading}
      onSeeAll={() => router.push("/for-you")}
    />
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<"movies" | "tv">("movies");

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_CLEARANCE }} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <SegmentedTabs
            value={mode}
            onChange={setMode}
            options={[
              { value: "movies", label: "Movies" },
              { value: "tv", label: "TV shows" },
            ]}
          />
          <View style={styles.topActions}>
            <CircleButton size={48} onPress={() => router.push("/cycle")} accessibilityLabel="Cycle">
              <Repeat size={22} color={colors.foreground} strokeWidth={2.2} />
            </CircleButton>
            <CircleButton size={48} onPress={() => router.push("/releases")} accessibilityLabel="Releases">
              <CalendarDays size={22} color={colors.foreground} strokeWidth={2.2} />
            </CircleButton>
            <CircleButton size={48} onPress={() => router.push("/library")} accessibilityLabel="Library">
              <UserRound size={22} color={colors.foreground} strokeWidth={2.2} />
            </CircleButton>
          </View>
        </View>
        {mode === "movies" ? <MoviesHome /> : <TvHome />}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing[4],
    paddingTop: spacing[3],
    paddingBottom: spacing[1],
  },
  topActions: { flexDirection: "row", gap: spacing[2.5] },
  section: { paddingTop: spacing[5], paddingBottom: spacing[1] },
});
