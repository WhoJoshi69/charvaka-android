import { useState } from "react";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import { ActivityIndicator, FlatList, LayoutAnimation, Linking, RefreshControl, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { Bookmark, MoreVertical, Play, ThumbsDown } from "lucide-react-native";

import { Shimmer } from "@/components/shimmer";
import { TrackerMenu } from "@/components/tracker-menu";
import { CircleButton } from "@/components/ui/circle-button";
import { PressableScale } from "@/components/ui/pressable-scale";
import { ThemedText } from "@/components/ui/themed-text";
import { useGrid } from "@/hooks/use-layout";
import { colors, fonts, radius, spacing, TAB_BAR_CLEARANCE } from "@/constants/theme";
import { articleQuery, useTrailerFeed, useTrailerMatch, type FeedTrailer } from "@/lib/firstshowing";
import { haptics } from "@/lib/haptics";
import { IMG, titleOf, yearOf } from "@/lib/tmdb";
import { toast } from "@/lib/toast";
import { DISLIKED_TRAILER, WATCHLIST, rowFromItem, useTracker, useTrackerActions } from "@/lib/tracker";

function FeedCard({ trailer }: { trailer: FeedTrailer }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { data: match } = useTrailerMatch(trailer.titles[0]);
  const { status } = useTracker();
  const { add } = useTrackerActions();
  const [opening, setOpening] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const dbType = match?.kind === "tv" ? "show" : "movie";
  const s = match ? status(match.item.id, dbType) : null;
  // Same rule as the web feed: once a title is in any list (or hidden), it leaves the feed.
  if (s && (s.watched || s.watchlist || s.hidden || s.dislikedTrailer || s.lists.length)) return null;

  const play = async () => {
    setOpening(true);
    try {
      const { youtubeId } = await qc.fetchQuery(articleQuery(trailer.url));
      if (youtubeId) await Linking.openURL(`https://www.youtube.com/watch?v=${youtubeId}`);
      else await WebBrowser.openBrowserAsync(trailer.url);
    } catch {
      await WebBrowser.openBrowserAsync(trailer.url);
    } finally {
      setOpening(false);
    }
  };

  const quickAdd = (list: string, message: string) => {
    if (!match) return;
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    add.mutate(rowFromItem(match.item, match.kind, list));
    haptics.success();
    toast.success(message);
  };

  return (
    <View style={styles.card}>
      <PressableScale scaleTo={0.98} onPress={play} accessibilityLabel={`Play ${trailer.headline}`}>
        <View style={styles.thumb}>
          {trailer.thumbnail ? (
            <Image source={{ uri: trailer.thumbnail }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
          ) : null}
          <View style={styles.playOverlay}>
            <View style={styles.playCircle}>
              {opening ? (
                <ActivityIndicator color={colors.primaryForeground} />
              ) : (
                <Play size={22} color={colors.primaryForeground} fill={colors.primaryForeground} />
              )}
            </View>
          </View>
        </View>
      </PressableScale>

      <ThemedText numberOfLines={2} style={styles.headline}>
        {trailer.headline}
      </ThemedText>
      {trailer.excerpt ? (
        <ThemedText variant="muted" numberOfLines={2} style={styles.excerpt}>
          {trailer.excerpt}
        </ThemedText>
      ) : null}

      {match ? (
        <View style={styles.matchRow}>
          <PressableScale
            scaleTo={0.98}
            style={styles.matchInfo}
            onPress={() => router.push(match.kind === "tv" ? `/tv/${match.item.id}` : `/movie/${match.item.id}`)}
            onLongPress={() => setMenuOpen(true)}
            delayLongPress={350}
          >
            {match.item.poster_path ? (
              <Image source={{ uri: IMG(match.item.poster_path, "w185") ?? "" }} style={styles.poster} contentFit="cover" />
            ) : (
              <View style={styles.poster} />
            )}
            <View style={{ flex: 1, minWidth: 0 }}>
              <ThemedText numberOfLines={1} style={styles.matchTitle}>
                {titleOf(match.item)}
              </ThemedText>
              <ThemedText variant="muted" numberOfLines={1} style={{ fontSize: 13 }}>
                {[yearOf(match.item) ?? "TBA", match.kind === "tv" ? "TV series" : "Movie"].join(" • ")}
              </ThemedText>
            </View>
          </PressableScale>
          <CircleButton size={40} onPress={() => quickAdd(WATCHLIST, "Added to watchlist")} accessibilityLabel="Add to watchlist">
            <Bookmark size={18} color={colors.foreground} />
          </CircleButton>
          <CircleButton
            size={40}
            onPress={() => quickAdd(DISLIKED_TRAILER, "Marked: didn't like the trailer")}
            accessibilityLabel="Didn't like the trailer"
          >
            <ThumbsDown size={18} color={colors.foreground} />
          </CircleButton>
          <TrackerMenu
            tmdbId={match.item.id}
            mediaType={dbType}
            makeRow={(list) => rowFromItem(match.item, match.kind, list)}
            title={titleOf(match.item)}
            open={menuOpen}
            onOpenChange={setMenuOpen}
            trigger={
              <View style={styles.more}>
                <MoreVertical size={18} color={colors.mutedForeground} />
              </View>
            }
          />
        </View>
      ) : null}
    </View>
  );
}

export function TrailerFeedList({ header }: { header: React.ReactElement }) {
  const { data, isLoading, isError, refetch, isRefetching, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useTrailerFeed();

  const { columns } = useGrid({ minItemWidth: 340, gap: 0, padding: 0 });
  // Pages can repeat an article when new posts shift the listing; keep the first copy.
  const seen = new Set<string>();
  const trailers = (data?.pages.flatMap((p) => p.trailers) ?? []).filter((t) =>
    seen.has(t.url) ? false : (seen.add(t.url), true),
  );

  return (
    <FlatList
      data={trailers}
      key={columns}
      numColumns={columns}
      keyExtractor={(t) => t.url}
      ListHeaderComponent={header}
      contentContainerStyle={{ paddingBottom: TAB_BAR_CLEARANCE }}
      renderItem={({ item }) => (
        <View style={{ width: `${100 / columns}%` }}>
          <FeedCard trailer={item} />
        </View>
      )}
      onEndReachedThreshold={1}
      onEndReached={() => {
        if (hasNextPage && !isFetchingNextPage) fetchNextPage();
      }}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching && !isFetchingNextPage}
          onRefresh={() => {
            refetch();
          }}
          tintColor={colors.primary}
          colors={[colors.primary]}
          progressBackgroundColor={colors.surface}
        />
      }
      ListEmptyComponent={
        isLoading ? (
          <View style={{ paddingHorizontal: spacing[4], gap: spacing[6] }}>
            {[0, 1].map((i) => (
              <Shimmer key={i} style={{ height: 190, borderRadius: radius.xl }} />
            ))}
          </View>
        ) : (
          <ThemedText variant="muted" style={styles.empty}>
            {isError ? "Couldn't load the trailer feed. Pull down to try again." : "No trailers found."}
          </ThemedText>
        )
      }
      ListFooterComponent={
        isFetchingNextPage ? <ActivityIndicator color={colors.primary} style={{ marginTop: spacing[4] }} /> : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  // Spacing lives on the card (not an ItemSeparatorComponent) so a card that hides itself
  // after being added to a list collapses to zero height instead of leaving a gap behind.
  card: { paddingHorizontal: spacing[4], paddingBottom: spacing[7] },
  thumb: {
    width: "100%",
    aspectRatio: 350 / 168,
    borderRadius: radius.xl,
    overflow: "hidden",
    backgroundColor: colors.card,
  },
  playOverlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  playCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingLeft: 3,
  },
  headline: { fontSize: 17, lineHeight: 22, fontFamily: fonts.sansBold, marginTop: spacing[3] },
  excerpt: { fontSize: 14, lineHeight: 20, marginTop: spacing[1] },
  matchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
    marginTop: spacing[3],
    padding: spacing[2],
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
  },
  matchInfo: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing[2.5], minWidth: 0 },
  poster: { width: 36, height: 54, borderRadius: radius.sm, backgroundColor: colors.card },
  matchTitle: { fontSize: 15, fontFamily: fonts.sansMedium },
  more: { width: 32, height: 40, alignItems: "center", justifyContent: "center" },
  empty: { textAlign: "center", padding: spacing[10] },
});
