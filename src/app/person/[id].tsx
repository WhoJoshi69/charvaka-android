import { useMemo, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { ExternalLink, Heart, MoreVertical, Star } from "lucide-react-native";

import { StatusBadges, TrackerMenu } from "@/components/tracker-menu";
import { Button } from "@/components/ui/button";
import { PressableScale } from "@/components/ui/pressable-scale";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ThemedText } from "@/components/ui/themed-text";
import { useRiseIn } from "@/hooks/use-rise-in";
import { colors, radius, spacing } from "@/constants/theme";
import { getPerson, IMG, kindOf, titleOf, yearOf, type PersonCreditItem } from "@/lib/tmdb";
import { rowFromItem, useTracker } from "@/lib/tracker";
import { useFavoriteActorActions, useFavoriteActors } from "@/lib/favorites";
import Animated from "react-native-reanimated";

function age(birthday?: string | null, deathday?: string | null) {
  if (!birthday) return null;
  const end = deathday ? new Date(deathday) : new Date();
  const start = new Date(birthday);
  let years = end.getFullYear() - start.getFullYear();
  const m = end.getMonth() - start.getMonth();
  if (m < 0 || (m === 0 && end.getDate() < start.getDate())) years--;
  return years;
}

function dedupeCredits(items: PersonCreditItem[]) {
  const byId = new Map<string, PersonCreditItem & { jobs: string[] }>();
  for (const c of items) {
    const key = `${kindOf(c)}-${c.id}`;
    const existing = byId.get(key);
    if (existing) {
      if (c.job && !existing.jobs.includes(c.job)) existing.jobs.push(c.job);
      if (c.character && !existing.character) existing.character = c.character;
    } else {
      byId.set(key, { ...c, jobs: c.job ? [c.job] : [] });
    }
  }
  return [...byId.values()].sort((a, b) => (yearOf(b) ?? 0) - (yearOf(a) ?? 0));
}

function FilmographyCard({ item, roleLabel, index }: { item: PersonCreditItem; roleLabel: string; index: number }) {
  const router = useRouter();
  const kind = kindOf(item);
  const year = yearOf(item);
  const poster = IMG(item.poster_path, "w342");
  const { status } = useTracker();
  const s = status(item.id, kind === "movie" ? "movie" : "show");
  const riseStyle = useRiseIn(index);
  const width = 110;
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <Animated.View style={[{ width }, riseStyle]}>
      <PressableScale
        onPress={() => router.push(kind === "movie" ? `/movie/${item.id}` : `/tv/${item.id}`)}
        onLongPress={() => setMenuOpen(true)}
        delayLongPress={350}
        scaleTo={0.95}
      >
        <View style={[styles.filmPoster, { width, height: width * 1.5 }]}>
          {poster ? (
            <Image source={{ uri: poster }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
          ) : (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
              <ThemedText variant="muted" style={{ fontSize: 11 }}>
                No poster
              </ThemedText>
            </View>
          )}
          <View style={styles.filmBadgeTop}>
            <StatusBadges status={s} size="sm" />
          </View>
          {item.vote_average ? (
            <View style={styles.filmRating}>
              <Star size={10} color={colors.primary} fill={colors.primary} />
              <ThemedText style={{ fontSize: 10, fontFamily: "Roboto_600SemiBold" }}>{item.vote_average.toFixed(1)}</ThemedText>
            </View>
          ) : null}
          <TrackerMenu
            tmdbId={item.id}
            mediaType={kind === "movie" ? "movie" : "show"}
            makeRow={(list) => rowFromItem(item, kind, list)}
            title={titleOf(item)}
            open={menuOpen}
            onOpenChange={setMenuOpen}
            trigger={
              <View style={styles.filmMenuTrigger}>
                <MoreVertical size={13} color={colors.foreground} />
              </View>
            }
          />
        </View>
        <ThemedText numberOfLines={1} style={{ marginTop: spacing[1.5], fontSize: 12, fontFamily: "Roboto_500Medium" }}>
          {titleOf(item)}
        </ThemedText>
        <ThemedText variant="muted" numberOfLines={1} style={{ fontSize: 11 }}>
          {roleLabel || "—"}
        </ThemedText>
      </PressableScale>
    </Animated.View>
  );
}

export default function PersonPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const personId = Number(id);
  const { data: person, isLoading } = useQuery({
    queryKey: ["person", personId],
    queryFn: () => getPerson(personId),
    enabled: Number.isFinite(personId),
  });
  const [tab, setTab] = useState<"cast" | "crew">("cast");

  const cast = useMemo(() => dedupeCredits(person?.combined_credits?.cast ?? []), [person]);
  const crew = useMemo(() => dedupeCredits(person?.combined_credits?.crew ?? []), [person]);

  const { isFavorite } = useFavoriteActors();
  const { add, remove } = useFavoriteActorActions();

  if (isLoading || !person) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const yearsActive = age(person.birthday, person.deathday);
  const profile = IMG(person.profile_path, "w500");
  const favorited = isFavorite(person.id);
  const busy = add.isPending || remove.isPending;
  const toggleFavorite = () =>
    favorited
      ? remove.mutate(person.id)
      : add.mutate({ actor_id: person.id, actor_name: person.name, actor_image: person.profile_path ?? null });

  const active = tab === "cast" ? cast : crew;
  const roleLabel = (c: PersonCreditItem) =>
    tab === "cast" ? (c.character ?? "") : (c as PersonCreditItem & { jobs: string[] }).jobs.join(", ") || c.department || "";

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing[4], paddingBottom: spacing[10] }}>
      <View style={styles.profileRow}>
        {profile ? (
          <Image source={{ uri: profile }} style={styles.profileImage} contentFit="cover" />
        ) : (
          <View style={[styles.profileImage, { backgroundColor: colors.surface }]} />
        )}
        <View style={{ flex: 1, gap: spacing[2] }}>
          {person.known_for_department ? (
            <View>
              <ThemedText variant="label">Known for</ThemedText>
              <ThemedText style={{ fontFamily: "Roboto_500Medium" }}>{person.known_for_department}</ThemedText>
            </View>
          ) : null}
          {person.birthday ? (
            <View>
              <ThemedText variant="label">{person.deathday ? "Lifespan" : "Birthday"}</ThemedText>
              <ThemedText style={{ fontFamily: "Roboto_500Medium", fontSize: 12 }}>
                {person.birthday}
                {person.deathday ? ` – ${person.deathday}` : ""}
                {yearsActive !== null ? ` (${yearsActive}${person.deathday ? "" : " yrs"})` : ""}
              </ThemedText>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.nameRow}>
        <ThemedText style={{ fontSize: 28, fontFamily: "Roboto_700Bold", flexShrink: 1 }}>
          {person.name}
        </ThemedText>
        <Button variant={favorited ? "default" : "secondary"} rounded size="sm" disabled={busy} onPress={toggleFavorite}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Heart size={14} color={favorited ? colors.primaryForeground : colors.foreground} fill={favorited ? colors.primaryForeground : "transparent"} />
            <ThemedText style={{ fontSize: 12, fontFamily: "Roboto_600SemiBold", color: favorited ? colors.primaryForeground : colors.foreground }}>
              {favorited ? "Favourited" : "Favourite"}
            </ThemedText>
          </View>
        </Button>
      </View>

      {person.external_ids?.imdb_id ? (
        <Pressable
          style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: spacing[2] }}
          onPress={() => Linking.openURL(`https://www.imdb.com/name/${person.external_ids!.imdb_id}`)}
        >
          <ThemedText style={{ color: colors.primary, fontSize: 13 }}>IMDb</ThemedText>
          <ExternalLink size={12} color={colors.primary} />
        </Pressable>
      ) : null}

      {person.biography ? (
        <View style={{ marginTop: spacing[5] }}>
          <ThemedText style={{ fontSize: 19, fontFamily: "Roboto_700Bold" }}>Biography</ThemedText>
          <ThemedText variant="muted" style={{ marginTop: spacing[2], fontSize: 15, lineHeight: 22 }}>
            {person.biography}
          </ThemedText>
        </View>
      ) : null}

      <View style={{ marginTop: spacing[6] }}>
        <View style={styles.filmographyHeader}>
          <ThemedText style={{ fontSize: 19, fontFamily: "Roboto_700Bold" }}>Filmography</ThemedText>
        </View>
        <SegmentedTabs
          value={tab}
          onChange={setTab}
          options={[
            { value: "cast", label: `Acting (${cast.length})` },
            { value: "crew", label: `Crew (${crew.length})` },
          ]}
        />

        {!active.length ? (
          <ThemedText variant="muted" style={{ marginTop: spacing[4] }}>
            Nothing to show.
          </ThemedText>
        ) : (
          <View style={styles.filmGrid}>
            {active.map((c, i) => (
              <FilmographyCard key={`${kindOf(c)}-${c.id}`} item={c} roleLabel={roleLabel(c)} index={i} />
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  profileRow: { flexDirection: "row", alignItems: "center", gap: spacing[4] },
  profileImage: { width: 120, height: 120, borderRadius: radius.full },
  nameRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing[3], marginTop: spacing[4] },
  filmographyHeader: { marginBottom: spacing[3] },
  filmGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing[3], marginTop: spacing[4] },
  filmPoster: {
    borderRadius: radius.lg,
    overflow: "hidden",
    backgroundColor: colors.card,
  },
  filmBadgeTop: { position: "absolute", left: spacing[1.5], top: spacing[1.5] },
  filmRating: {
    position: "absolute",
    right: spacing[1.5],
    top: spacing[1.5],
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    backgroundColor: "rgba(21,25,31,0.8)",
    borderRadius: radius.full,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  filmMenuTrigger: {
    position: "absolute",
    right: spacing[1.5],
    bottom: spacing[1.5],
    width: 26,
    height: 26,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(21,25,31,0.85)",
  },
});
