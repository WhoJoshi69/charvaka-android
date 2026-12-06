import { useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { Check, CheckCheck, MoreHorizontal } from "lucide-react-native";

import { TrackerMenu } from "@/components/tracker-menu";
import { CircleButton } from "@/components/ui/circle-button";
import { Button } from "@/components/ui/button";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { getSeason, getTv, IMG, runtimeLabel } from "@/lib/tmdb";
import { WATCHED, rowFromEpisode, useTracker, useTrackerActions } from "@/lib/tracker";

/** Muted paragraph clamped to a few lines; tap to expand or collapse. */
function ExpandableText({ text, lines, style }: { text: string; lines: number; style?: object }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <Pressable onPress={() => setExpanded((v) => !v)} hitSlop={4}>
      <ThemedText variant="muted" numberOfLines={expanded ? undefined : lines} style={[{ fontSize: 14, lineHeight: 20 }, style]}>
        {text}
      </ThemedText>
    </Pressable>
  );
}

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
      contentContainerStyle={{ paddingBottom: spacing[12] }}
      ItemSeparatorComponent={() => <View style={styles.divider} />}
      ListHeaderComponent={
        <View>
          <View style={styles.header}>
            {seasonData.poster_path ? (
              <Image source={{ uri: IMG(seasonData.poster_path, "w342") ?? "" }} style={styles.headerPoster} contentFit="cover" />
            ) : null}
            <View style={{ flex: 1, minWidth: 0 }}>
              <ThemedText variant="muted" numberOfLines={1} style={{ fontSize: 14 }}>
                {show.name}
              </ThemedText>
              <ThemedText style={{ fontSize: 26, fontFamily: fonts.sansBold, marginTop: 2 }}>{seasonData.name}</ThemedText>
              <ThemedText variant="muted" style={{ marginTop: 2, fontSize: 14 }}>
                {seasonData.air_date?.slice(0, 4) ?? "TBA"} • {seasonData.episodes.length} episodes
              </ThemedText>
              <View style={styles.progressRow}>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${pct}%` }]} />
                </View>
              </View>
              <View style={styles.progressLabels}>
                <ThemedText style={styles.progressLabel}>
                  {watchedCount}/{seasonData.episodes.length}
                </ThemedText>
                <ThemedText style={styles.progressLabel}>{pct}%</ThemedText>
              </View>
            </View>
          </View>
          {seasonData.overview ? (
            <View style={{ paddingHorizontal: spacing[4], marginBottom: spacing[4] }}>
              <ExpandableText text={seasonData.overview} lines={3} style={{ fontSize: 15, lineHeight: 22 }} />
            </View>
          ) : null}
          <View style={{ paddingHorizontal: spacing[4], marginBottom: spacing[4] }}>
            <Button rounded onPress={markAll} disabled={add.isPending || pct === 100}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <CheckCheck size={18} color={colors.primaryForeground} strokeWidth={2.4} />
                <ThemedText style={{ color: colors.primaryForeground, fontFamily: fonts.sansBold, fontSize: 15 }}>
                  {pct === 100 ? "Season watched" : "Mark season watched"}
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
          <View style={styles.episodeItem}>
          <View style={styles.episodeCard}>
            <View style={styles.episodeStillWrap}>
              {ep.still_path ? (
                <Image source={{ uri: IMG(ep.still_path, "w300") ?? "" }} style={StyleSheet.absoluteFill} contentFit="cover" />
              ) : (
                <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.surface2 }]} />
              )}
              {ep.vote_average ? (
                <View style={styles.episodeBadge}>
                  <ThemedText style={{ fontSize: 12, fontFamily: fonts.sansBold }}>{ep.vote_average.toFixed(1)}</ThemedText>
                </View>
              ) : null}
            </View>

            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <ThemedText style={styles.episodeCode}>
                S{String(ep.season_number).padStart(2, "0")} | E{ep.episode_number}
              </ThemedText>
              <ThemedText numberOfLines={2} style={{ fontFamily: fonts.sansMedium, fontSize: 16 }}>
                {ep.name}
              </ThemedText>
              <ThemedText variant="muted" style={{ fontSize: 13 }}>
                {ep.air_date ?? "TBA"}
                {ep.runtime ? ` • ${runtimeLabel(ep.runtime)}` : ""}
              </ThemedText>
            </View>

            <View style={{ gap: spacing[2], alignItems: "center", justifyContent: "center" }}>
              <CircleButton
                size={48}
                tone={s.watched ? "active" : "default"}
                accessibilityLabel={s.watched ? "Mark unwatched" : "Mark watched"}
                onPress={() =>
                  s.watched
                    ? remove.mutate({ listName: WATCHED, tmdbId: ep.id, mediaType: "episode" })
                    : add.mutate(makeRow(WATCHED))
                }
              >
                <Check size={22} color={s.watched ? colors.primaryForeground : colors.foreground} strokeWidth={2.6} />
              </CircleButton>
              <TrackerMenu
                tmdbId={ep.id}
                mediaType="episode"
                makeRow={makeRow}
                trigger={
                  <View style={styles.episodeMenuTrigger}>
                    <MoreHorizontal size={18} color={colors.mutedForeground} />
                  </View>
                }
              />
            </View>
          </View>
          {ep.overview ? <ExpandableText text={ep.overview} lines={2} style={{ marginTop: spacing[2] }} /> : null}
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  header: { flexDirection: "row", gap: spacing[4], paddingHorizontal: spacing[4], paddingTop: spacing[2], paddingBottom: spacing[4] },
  headerPoster: { width: 100, height: 150, borderRadius: radius.lg },
  progressRow: { marginTop: spacing[3] },
  progressTrack: { height: 8, borderRadius: radius.full, backgroundColor: "#353d45", overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: radius.full, backgroundColor: colors.primary },
  progressLabels: { flexDirection: "row", justifyContent: "space-between", marginTop: spacing[1.5] },
  progressLabel: { fontSize: 14, fontFamily: fonts.sansMedium, color: colors.mutedForeground },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: "rgba(255,255,255,0.10)", marginHorizontal: spacing[4] },
  episodeItem: { marginHorizontal: spacing[4], paddingVertical: spacing[3] },
  episodeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
  },
  episodeStillWrap: {
    width: 128,
    aspectRatio: 16 / 9,
    borderRadius: radius.lg,
    overflow: "hidden",
    backgroundColor: colors.card,
  },
  episodeCode: { fontSize: 13, fontFamily: fonts.sansBold, color: colors.primary },
  episodeBadge: {
    position: "absolute",
    right: 5,
    top: 5,
    backgroundColor: "rgba(21,25,31,0.8)",
    borderRadius: radius.sm,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  episodeMenuTrigger: {
    width: 32,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
});
