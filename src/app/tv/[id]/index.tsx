import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, FlatList, Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { Bookmark, Check, ExternalLink, Play } from "lucide-react-native";

import { MediaCard } from "@/components/media-card";
import { CastRow, DetailHero, FactPanel } from "@/components/detail-parts";
import { StatusBadges, TrackerMenu } from "@/components/tracker-menu";
import { Button } from "@/components/ui/button";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, spacing, radius } from "@/constants/theme";
import { getTv, IMG, pickLogo, runtimeLabel } from "@/lib/tmdb";
import { WATCHED, WATCHLIST, rowFromItem, useTracker, useTrackerActions } from "@/lib/tracker";

export default function TvPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const showId = Number(id);
  const { data: show, isLoading } = useQuery({
    queryKey: ["detail", "tv", showId],
    queryFn: () => getTv(showId),
    enabled: Number.isFinite(showId),
  });

  const { status } = useTracker();
  const { add, remove } = useTrackerActions();

  if (isLoading || !show) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const s = status(show.id, "show");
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
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ paddingBottom: spacing[10] }}>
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
          show.first_air_date ?? null,
          show.number_of_seasons ? `${show.number_of_seasons} seasons` : null,
          show.number_of_episodes ? `${show.number_of_episodes} episodes` : null,
          runtimeLabel(show.episode_run_time?.[0] ?? null),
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
              tmdbId={show.id}
              mediaType="show"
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

      <View style={{ paddingHorizontal: spacing[4], paddingTop: spacing[6] }}>
        <ThemedText variant="display" style={{ fontSize: 20, marginBottom: spacing[3] }}>
          Seasons
        </ThemedText>
        <View style={{ gap: spacing[3] }}>
          {(show.seasons ?? []).map((season) => (
            <Pressable
              key={season.id}
              style={styles.seasonRow}
              onPress={() => router.push(`/tv/${show.id}/season/${season.season_number}`)}
            >
              {season.poster_path ? (
                <Image source={{ uri: IMG(season.poster_path, "w185") ?? "" }} style={styles.seasonPoster} contentFit="cover" />
              ) : (
                <View style={[styles.seasonPoster, { backgroundColor: colors.surface2 }]} />
              )}
              <View style={{ flex: 1, minWidth: 0 }}>
                <ThemedText style={{ fontFamily: "Sora_500Medium" }}>{season.name}</ThemedText>
                <ThemedText variant="muted" style={{ fontSize: 12 }}>
                  {season.air_date?.slice(0, 4) ?? "TBA"} · {season.episode_count} episodes
                </ThemedText>
              </View>
            </Pressable>
          ))}
        </View>
      </View>

      <CastRow cast={cast} />

      {show.recommendations?.results?.length ? (
        <View style={{ paddingTop: spacing[3] }}>
          <ThemedText variant="display" style={{ fontSize: 20, paddingHorizontal: spacing[4], marginBottom: spacing[3] }}>
            More like this
          </ThemedText>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={show.recommendations.results.slice(0, 14)}
            keyExtractor={(r) => String(r.id)}
            contentContainerStyle={{ paddingHorizontal: spacing[4], gap: spacing[4] }}
            renderItem={({ item, index }) => <MediaCard item={item} kind="tv" index={index} />}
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
  seasonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing[3],
  },
  seasonPoster: { width: 56, height: 84, borderRadius: radius.md },
});
