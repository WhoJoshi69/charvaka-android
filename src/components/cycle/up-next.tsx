import { useMemo } from "react";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Animated from "react-native-reanimated";
import { Check, Info, Shuffle } from "lucide-react-native";

import { RatingRing } from "@/components/rating-ring";
import { Button } from "@/components/ui/button";
import { PressableScale } from "@/components/ui/pressable-scale";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { useLayout } from "@/hooks/use-layout";
import { useRiseIn } from "@/hooks/use-rise-in";
import { useCycleActions, type Cycle, type CycleItem } from "@/lib/cycle";
import { haptics } from "@/lib/haptics";
import { IMG, getMovie, getSeason, getTv, languageName, runtimeLabel, type TvDetails } from "@/lib/tmdb";
import { toast } from "@/lib/toast";
import { WATCHED, rowFromEpisode, rowFromItem, useTracker, useTrackerActions } from "@/lib/tracker";

/** First episode of a season item that isn't in history yet. */
function useNextEpisode(item: CycleItem) {
  const { rows } = useTracker();
  const season = item.seasonNumber ?? 0;
  const { data } = useQuery({
    queryKey: ["season", item.tmdbId, season],
    queryFn: () => getSeason(item.tmdbId, season),
    enabled: item.kind === "season",
  });
  return useMemo(() => {
    if (item.kind !== "season" || !data) return null;
    const seen = new Set(
      rows
        .filter(
          (r) =>
            r.listName === WATCHED &&
            r.mediaType === "episode" &&
            r.tmdbShowId === item.tmdbId &&
            r.seasonNumber === season,
        )
        .map((r) => r.episodeNumber),
    );
    return data.episodes.find((e) => !seen.has(e.episode_number)) ?? null;
  }, [data, item.kind, item.tmdbId, rows, season]);
}

const kindLabel = (item: CycleItem) =>
  item.kind === "season" ? `Season ${item.seasonNumber}` : item.kind === "standup" ? "Stand-up" : "Movie";

/** The one thing to watch now; wide screens also get a short look at what follows it. */
export function UpNext({ item, queue, cycle }: { item: CycleItem; queue: CycleItem[]; cycle: Cycle }) {
  const router = useRouter();
  const { wide } = useLayout();
  const riseStyle = useRiseIn(2);
  const episode = useNextEpisode(item);
  const { add } = useTrackerActions();
  const { reroll } = useCycleActions();

  const isSeason = item.kind === "season";
  const kind = item.mediaType === "movie" ? "movie" : "tv";
  // Same key as the detail screens, so opening the title is instant.
  const { data } = useQuery({
    queryKey: ["detail", kind, item.tmdbId],
    queryFn: () => (kind === "movie" ? getMovie(item.tmdbId) : getTv(item.tmdbId)),
    staleTime: Infinity,
    retry: 1,
  });

  const backdrop = IMG(data?.backdrop_path ?? item.backdrop, wide ? "w1280" : "w780");
  const poster = IMG(item.poster ?? data?.poster_path, "w342");
  const overview = episode?.overview || data?.overview;
  const runtime = isSeason
    ? episode?.runtime
    : (data?.runtime ?? (data as TvDetails | undefined)?.episode_run_time?.[0]);
  const facts = [
    isSeason ? null : item.year,
    runtimeLabel(runtime),
    data?.original_language ? languageName(data.original_language) : null,
    data?.genres?.[0]?.name,
  ]
    .filter(Boolean)
    .join(" • ");

  const markWatched = async () => {
    haptics.tap();
    try {
      if (isSeason) {
        if (!episode) return;
        await add.mutateAsync(rowFromEpisode(episode, { id: item.tmdbId, name: item.title }, WATCHED));
        toast.success(`Watched episode ${episode.episode_number}`);
      } else {
        if (!data) return;
        await add.mutateAsync(rowFromItem(data, kind, WATCHED));
        toast.success(`Watched “${item.title}”`);
      }
      haptics.success();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    }
  };

  const swap = async () => {
    haptics.tap();
    try {
      const pick = await reroll.mutateAsync({ cycle, item });
      toast.success(`Swapped in “${pick.title}”`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't swap");
    }
  };

  const openDetail = () =>
    router.push(
      isSeason
        ? `/tv/${item.tmdbId}/season/${item.seasonNumber}`
        : kind === "movie"
          ? `/movie/${item.tmdbId}`
          : `/tv/${item.tmdbId}`,
    );

  return (
    <Animated.View style={[styles.panel, riseStyle]}>
      <View style={[styles.art, wide && styles.artWide]}>
        {backdrop ? (
          <Image
            source={{ uri: backdrop }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            contentPosition="top"
            transition={300}
          />
        ) : null}
        <LinearGradient
          colors={["rgba(30,35,41,0.1)", "rgba(30,35,41,0.55)", colors.surface]}
          locations={[0, 0.55, 1]}
          style={StyleSheet.absoluteFill}
        />
        {wide ? (
          <LinearGradient
            colors={["rgba(30,35,41,0.92)", "rgba(30,35,41,0.7)", "rgba(30,35,41,0)"]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
      </View>

      <View style={[styles.body, wide && styles.bodyWide]}>
        <View style={{ flex: wide ? 1 : undefined, gap: spacing[4] }}>
          <View style={styles.head}>
            {poster ? (
              <PressableScale onPress={openDetail} style={[styles.poster, wide && styles.posterWide]}>
                <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
              </PressableScale>
            ) : null}
            <View style={styles.headText}>
              <ThemedText variant="eyebrow">Up next • {kindLabel(item)}</ThemedText>
              <ThemedText style={[styles.title, wide && styles.titleWide]} numberOfLines={3}>
                {item.title}
              </ThemedText>
              {episode ? (
                <ThemedText style={styles.episode} numberOfLines={2}>
                  Episode {episode.episode_number}
                  {episode.name ? ` • ${episode.name}` : ""}
                </ThemedText>
              ) : null}
              <View style={styles.facts}>
                {data?.vote_average ? <RatingRing value={data.vote_average} size={30} /> : null}
                <ThemedText variant="muted" style={styles.factText}>
                  {facts}
                </ThemedText>
              </View>
            </View>
          </View>

          {overview ? (
            <ThemedText variant="muted" numberOfLines={3} style={styles.overview}>
              {overview}
            </ThemedText>
          ) : null}

          <View style={styles.actions}>
            <Button
              rounded
              style={wide ? undefined : { flex: 1 }}
              loading={add.isPending}
              disabled={isSeason ? !episode : !data}
              onPress={markWatched}
            >
              <Check size={18} color={colors.primaryForeground} strokeWidth={2.6} />
              <ThemedText style={styles.primaryText}>{isSeason ? "Episode watched" : "Mark watched"}</ThemedText>
            </Button>
            <Button
              size="icon"
              variant="secondary"
              onPress={openDetail}
              accessibilityLabel={isSeason ? "Open season" : "Details"}
            >
              <Info size={20} color={colors.foreground} />
            </Button>
            {!isSeason ? (
              <Button
                size="icon"
                variant="secondary"
                loading={reroll.isPending}
                onPress={swap}
                accessibilityLabel={`Swap ${item.title} for another pick`}
              >
                <Shuffle size={19} color={colors.foreground} />
              </Button>
            ) : null}
          </View>
        </View>

        {wide && queue.length ? (
          <View style={styles.queue}>
            <ThemedText variant="label">After that</ThemedText>
            {queue.map((q) => (
              <PressableScale
                key={q.key}
                onPress={() => router.push(q.mediaType === "movie" ? `/movie/${q.tmdbId}` : `/tv/${q.tmdbId}`)}
                style={styles.queueRow}
              >
                <View style={styles.queuePoster}>
                  {q.poster ? (
                    <Image
                      source={{ uri: IMG(q.poster, "w154") ?? "" }}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                    />
                  ) : null}
                </View>
                <View style={{ flex: 1 }}>
                  <ThemedText numberOfLines={1}>{q.title}</ThemedText>
                  <ThemedText variant="muted" style={{ fontSize: 13 }}>
                    {q.year ? `${q.year} • ` : ""}
                    {kindLabel(q)}
                  </ThemedText>
                </View>
              </PressableScale>
            ))}
          </View>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  panel: {
    marginHorizontal: spacing[4],
    borderRadius: radius["2xl"],
    overflow: "hidden",
    backgroundColor: colors.surface,
  },
  art: { position: "absolute", top: 0, left: 0, right: 0, height: 210 },
  artWide: { height: "100%" },
  body: { padding: spacing[4], paddingTop: 96 },
  bodyWide: { flexDirection: "row", alignItems: "flex-end", gap: spacing[6], padding: spacing[6], paddingTop: 72 },
  head: { flexDirection: "row", alignItems: "flex-end", gap: spacing[4] },
  poster: {
    width: 104,
    height: 156,
    borderRadius: radius.lg,
    overflow: "hidden",
    backgroundColor: colors.card,
  },
  posterWide: { width: 148, height: 222 },
  headText: { flex: 1, minWidth: 0, gap: spacing[1] },
  title: { fontFamily: fonts.sansBold, fontSize: 26, lineHeight: 31, letterSpacing: -0.3 },
  titleWide: { fontSize: 34, lineHeight: 40 },
  episode: { fontFamily: fonts.sansMedium, fontSize: 15 },
  facts: { flexDirection: "row", alignItems: "center", gap: spacing[2], marginTop: spacing[1] },
  factText: { flex: 1, fontSize: 13, lineHeight: 18 },
  overview: { lineHeight: 21 },
  actions: { flexDirection: "row", alignItems: "center", gap: spacing[2] },
  primaryText: { fontFamily: fonts.sansSemibold, fontSize: 15, color: colors.primaryForeground },
  queue: {
    width: 260,
    gap: spacing[3],
    padding: spacing[4],
    borderRadius: radius.xl,
    backgroundColor: "rgba(21,25,31,0.72)",
  },
  queueRow: { flexDirection: "row", alignItems: "center", gap: spacing[3] },
  queuePoster: { width: 40, height: 60, borderRadius: radius.sm, overflow: "hidden", backgroundColor: colors.card },
});
