import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, FlatList, Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { useMemo } from "react";
import { format, parseISO } from "date-fns";
import { CheckCheck, ExternalLink, List as ListIcon, ThumbsDown, Plus } from "lucide-react-native";

import { MediaCard } from "@/components/media-card";
import { ProductionRow } from "@/components/studio-logo";
import { AiPicksButton } from "@/components/ai-picks-button";
import { CastRow, DetailActionBar, DetailHero, FactPanel, StatusPills } from "@/components/detail-parts";
import { TrackerMenu } from "@/components/tracker-menu";
import { CircleButton } from "@/components/ui/circle-button";
import { SectionHeader } from "@/components/ui/section-header";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, spacing, radius } from "@/constants/theme";
import { getTv, IMG, pickLogo, runtimeLabel } from "@/lib/tmdb";
import { DISLIKED_TRAILER, WATCHED, WATCHLIST, rowFromItem, useTracker, useTrackerActions } from "@/lib/tracker";

export default function TvPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const showId = Number(id);
  const { data: show, isLoading } = useQuery({
    queryKey: ["detail", "tv", showId],
    queryFn: () => getTv(showId),
    enabled: Number.isFinite(showId),
  });

  const { status, rows } = useTracker();
  const { add, remove } = useTrackerActions();

  // Episodes of this show the user has marked watched, keyed "season:episode".
  const watchedEpisodes = useMemo(() => {
    const out = new Set<string>();
    for (const r of rows) {
      if (r.listName === WATCHED && r.mediaType === "episode" && r.tmdbShowId === showId) {
        out.add(`${r.seasonNumber}:${r.episodeNumber}`);
      }
    }
    return out;
  }, [rows, showId]);

  if (isLoading || !show) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const s = status(show.id, "show");
  const totalEpisodes = show.number_of_episodes ?? 0;
  const seasonWatched = (n: number) => {
    let c = 0;
    for (const key of watchedEpisodes) if (key.startsWith(`${n}:`)) c++;
    return c;
  };
  const trailer = show.videos?.results?.find((v) => v.site === "YouTube" && v.type === "Trailer");
  const makeRow = (list: string) => rowFromItem(show, "tv", list);
  const logo = IMG(pickLogo(show.images)?.file_path, "w500");
  const toggle = (list: string, active: boolean) =>
    active
      ? remove.mutate({ listName: list, tmdbId: show.id, mediaType: "show" })
      : add.mutate(makeRow(list));

  const cast = (show.aggregate_credits?.cast ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    character: c.roles?.[0]?.character ?? "",
    profile_path: c.profile_path,
  }));

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ paddingBottom: spacing[12] }}>
      <DetailHero
        title={show.name ?? "TV show"}
        logo={logo}
        tagline={show.tagline}
        backdrop={show.backdrop_path}
        poster={show.poster_path}
        vote={show.vote_average}
        genres={show.genres}
        overview={show.overview}
        facts={[
          show.first_air_date?.slice(0, 4) ?? null,
          show.status === "Returning Series" ? "Continuing" : (show.status ?? null),
          show.number_of_seasons ? `${show.number_of_seasons} seasons` : null,
          runtimeLabel(show.episode_run_time?.[0] ?? null),
        ]}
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
              <TrackerMenu tmdbId={show.id} mediaType="show" makeRow={makeRow} trigger={button} />
            )}
            onTrailer={trailer ? () => Linking.openURL(`https://youtube.com/watch?v=${trailer.key}`) : undefined}
          />
        }
        extra={
          <StatusPills
            items={[
              ...(totalEpisodes
                ? [{ icon: <CheckCheck size={14} color={colors.mutedForeground} />, label: `${watchedEpisodes.size}/${totalEpisodes} episodes` }]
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
            { label: "Status", value: show.status ?? "—" },
            { label: "Created by", value: show.created_by?.map((c) => c.name).join(", ") || "—" },
            { label: "Network", value: show.production_companies?.[0]?.name ?? "—" },
            {
              label: "Links",
              value: show.external_ids?.imdb_id ? (
                <Pressable
                  style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
                  onPress={() => Linking.openURL(`https://www.imdb.com/title/${show.external_ids!.imdb_id}`)}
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

      <View style={{ paddingTop: spacing[6] }}>
        <SectionHeader title="Seasons" size="md" subtitle={show.seasons?.length ? String(show.seasons.length) : undefined} />
        <View style={{ paddingHorizontal: spacing[4] }}>
          {(show.seasons ?? []).map((season, idx) => {
            const seen = seasonWatched(season.season_number);
            const total = season.episode_count ?? 0;
            const complete = total > 0 && seen >= total;
            const pct = total ? Math.min(1, seen / total) : 0;
            const open = () => router.push(`/tv/${show.id}/season/${season.season_number}`);
            return (
              <Pressable key={season.id} style={[styles.seasonRow, idx > 0 && styles.seasonDivider]} onPress={open}>
                <View style={styles.seasonPosterWrap}>
                  {season.poster_path ? (
                    <Image source={{ uri: IMG(season.poster_path, "w185") ?? "" }} style={StyleSheet.absoluteFill} contentFit="cover" />
                  ) : null}
                  {season.vote_average ? (
                    <View style={styles.seasonRating}>
                      <ThemedText style={styles.seasonRatingText}>{season.vote_average.toFixed(1)}</ThemedText>
                    </View>
                  ) : null}
                  {pct > 0 ? <View style={[styles.seasonProgress, { width: `${pct * 100}%` }]} /> : null}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <ThemedText style={styles.seasonName} numberOfLines={1}>
                    {season.name}
                  </ThemedText>
                  <ThemedText variant="muted" style={{ fontSize: 15, marginTop: 2 }}>
                    {season.air_date ? format(parseISO(season.air_date), "MMM d, yyyy") : "TBA"}
                  </ThemedText>
                </View>
                <ThemedText variant="muted" style={{ fontSize: 16 }}>
                  {seen}/{total}
                </ThemedText>
                <CircleButton size={50} tone={complete ? "active" : "default"} onPress={open} accessibilityLabel={`Open ${season.name}`}>
                  {complete ? (
                    <CheckCheck size={22} color={colors.primaryForeground} strokeWidth={2.6} />
                  ) : (
                    <Plus size={22} color={colors.foreground} strokeWidth={2.2} />
                  )}
                </CircleButton>
              </Pressable>
            );
          })}
        </View>
      </View>

      <CastRow cast={cast} onSeeAll={() => router.push(`/credits/tv/${show.id}`)} />
      <ProductionRow networks={show.networks} companies={show.production_companies} />

      <View style={{ paddingTop: spacing[6] }}>
        <SectionHeader title="More like this" size="md" right={<AiPicksButton item={show} kind="tv" />} />
      </View>
      {show.recommendations?.results?.length ? (
        <View>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={show.recommendations.results.slice(0, 14)}
            keyExtractor={(r) => String(r.id)}
            contentContainerStyle={{ paddingHorizontal: spacing[4], gap: spacing[3] }}
            renderItem={({ item, index }) => <MediaCard item={item} kind="tv" index={index} />}
          />
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  seasonRow: { flexDirection: "row", alignItems: "center", gap: spacing[3], paddingVertical: spacing[3] },
  seasonDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "rgba(255,255,255,0.10)" },
  seasonPosterWrap: {
    width: 72,
    height: 108,
    borderRadius: radius.md,
    overflow: "hidden",
    backgroundColor: colors.card,
  },
  seasonRating: {
    position: "absolute",
    top: 4,
    right: 4,
    backgroundColor: "rgba(21,25,31,0.8)",
    borderRadius: radius.sm,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  seasonRatingText: { fontSize: 12, fontFamily: fonts.sansBold },
  seasonProgress: { position: "absolute", left: 0, bottom: 0, height: 5, backgroundColor: colors.primary },
  seasonName: { fontSize: 20, fontFamily: fonts.sansMedium },
});
