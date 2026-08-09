import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, FlatList, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { Check, MoreVertical } from "lucide-react-native";

import { BackLink } from "@/components/detail-parts";
import { StatusBadges, TrackerMenu } from "@/components/tracker-menu";
import { Button } from "@/components/ui/button";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, radius, spacing } from "@/constants/theme";
import { getSeason, getTv, IMG, runtimeLabel } from "@/lib/tmdb";
import { WATCHED, rowFromEpisode, useTracker, useTrackerActions } from "@/lib/tracker";

export default function SeasonPage() {
  const { id, season } = useLocalSearchParams<{ id: string; season: string }>();
  const showId = Number(id);
  const seasonNumber = Number(season);

  const { data, isLoading } = useQuery({
    queryKey: ["season", showId, seasonNumber],
    queryFn: async () => {
      const [show, seasonData] = await Promise.all([getTv(showId), getSeason(showId, seasonNumber)]);
      return { show, season: seasonData };
    },
    enabled: Number.isFinite(showId) && Number.isFinite(seasonNumber),
  });

  const { status } = useTracker();
  const { add, remove } = useTrackerActions();

  if (isLoading || !data) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const { show, season: seasonData } = data;
  const watchedCount = seasonData.episodes.filter((e) => status(e.id, "episode").watched).length;
  const pct = seasonData.episodes.length ? Math.round((watchedCount / seasonData.episodes.length) * 100) : 0;

  const markAll = async () => {
    for (const ep of seasonData.episodes) {
      if (!status(ep.id, "episode").watched) await add.mutateAsync(rowFromEpisode(ep, show, WATCHED));
    }
  };

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      data={seasonData.episodes}
      keyExtractor={(ep) => String(ep.id)}
      contentContainerStyle={{ paddingBottom: spacing[10] }}
      ItemSeparatorComponent={() => <View style={{ height: spacing[3] }} />}
      ListHeaderComponent={
        <View>
          <BackLink label={show.name ?? "Show"} />
          <View style={styles.header}>
            {seasonData.poster_path ? (
              <Image source={{ uri: IMG(seasonData.poster_path, "w342") ?? "" }} style={styles.headerPoster} contentFit="cover" />
            ) : null}
            <View style={{ flex: 1, minWidth: 0 }}>
              <ThemedText variant="display" style={{ fontSize: 24 }}>
                {seasonData.name}
              </ThemedText>
              <ThemedText variant="muted" style={{ marginTop: 2, fontSize: 12 }}>
                {seasonData.air_date?.slice(0, 4) ?? "TBA"} · {seasonData.episodes.length} episodes · {watchedCount} watched
              </ThemedText>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${pct}%` }]} />
              </View>
            </View>
          </View>
          <View style={{ paddingHorizontal: spacing[4], marginBottom: spacing[4] }}>
            <Button rounded onPress={markAll} disabled={add.isPending}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Check size={15} color={colors.primaryForeground} />
                <ThemedText style={{ color: colors.primaryForeground, fontFamily: "Sora_600SemiBold" }}>
                  Mark season watched
                </ThemedText>
              </View>
            </Button>
          </View>
        </View>
      }
      renderItem={({ item: ep }) => {
        const s = status(ep.id, "episode");
        const makeRow = (list: string) => rowFromEpisode(ep, show, list);
        return (
          <View style={styles.episodeCard}>
            <View style={styles.episodeStillWrap}>
              {ep.still_path ? (
                <Image source={{ uri: IMG(ep.still_path, "w300") ?? "" }} style={StyleSheet.absoluteFill} contentFit="cover" />
              ) : (
                <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.surface2 }]} />
              )}
              <View style={styles.episodeBadge}>
                <ThemedText style={{ fontSize: 10, fontFamily: "Sora_600SemiBold" }}>
                  S{ep.season_number}E{ep.episode_number}
                </ThemedText>
              </View>
            </View>

            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[2] }}>
                <ThemedText numberOfLines={1} style={{ fontFamily: "Sora_500Medium", flexShrink: 1 }}>
                  {ep.name}
                </ThemedText>
                <StatusBadges status={s} size="sm" />
              </View>
              <ThemedText variant="muted" style={{ fontSize: 11 }}>
                {ep.air_date ?? "TBA"}
                {ep.runtime ? ` · ${runtimeLabel(ep.runtime)}` : ""}
                {ep.vote_average ? ` · ★ ${ep.vote_average.toFixed(1)}` : ""}
              </ThemedText>
              <ThemedText variant="muted" numberOfLines={2} style={{ fontSize: 12, marginTop: 2 }}>
                {ep.overview}
              </ThemedText>
            </View>

            <View style={{ gap: spacing[2] }}>
              <Button
                size="sm"
                rounded
                variant={s.watched ? "default" : "secondary"}
                onPress={() =>
                  s.watched
                    ? remove.mutate({ listName: WATCHED, tmdbId: ep.id, mediaType: "episode" })
                    : add.mutate(makeRow(WATCHED))
                }
              >
                <Check size={13} color={s.watched ? colors.primaryForeground : colors.foreground} />
              </Button>
              <TrackerMenu
                tmdbId={ep.id}
                mediaType="episode"
                makeRow={makeRow}
                trigger={
                  <View style={styles.episodeMenuTrigger}>
                    <MoreVertical size={15} color={colors.foreground} />
                  </View>
                }
              />
            </View>
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  header: { flexDirection: "row", gap: spacing[4], paddingHorizontal: spacing[4], paddingTop: spacing[2], paddingBottom: spacing[4] },
  headerPoster: { width: 88, height: 132, borderRadius: radius.lg },
  progressTrack: { height: 6, borderRadius: radius.full, backgroundColor: colors.surface2, marginTop: spacing[3], overflow: "hidden" },
  progressFill: { height: "100%", backgroundColor: colors.gold },
  episodeCard: {
    flexDirection: "row",
    gap: spacing[3],
    marginHorizontal: spacing[4],
    padding: spacing[3],
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },
  episodeStillWrap: { width: 110, aspectRatio: 16 / 9, borderRadius: radius.md, overflow: "hidden" },
  episodeBadge: {
    position: "absolute",
    left: spacing[1.5],
    top: spacing[1.5],
    backgroundColor: "rgba(4,4,5,0.85)",
    borderRadius: radius.full,
    paddingHorizontal: spacing[1.5],
    paddingVertical: 1,
  },
  episodeMenuTrigger: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.secondary,
  },
});
