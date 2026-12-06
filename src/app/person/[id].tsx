import { useMemo, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, FlatList, Linking, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { format, parseISO } from "date-fns";
import { ExternalLink, Heart, MoreVertical, Star } from "lucide-react-native";

import { FactPanel } from "@/components/detail-parts";
import { SectionHeader } from "@/components/ui/section-header";

import { StatusBadges, TrackerMenu } from "@/components/tracker-menu";
import { Button } from "@/components/ui/button";
import { PressableScale } from "@/components/ui/pressable-scale";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ThemedText } from "@/components/ui/themed-text";
import { useRiseIn } from "@/hooks/use-rise-in";
import { colors, fonts, radius, spacing } from "@/constants/theme";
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

type Credit = PersonCreditItem & { jobs: string[] };

const prettyDate = (d: string) => {
  try {
    return format(parseISO(d), "d MMM yyyy");
  } catch {
    return d;
  }
};

const roleOf = (c: Credit, acting: boolean) => (acting ? (c.character ?? "") : c.jobs.join(", ") || c.department || "");

/** Newest first, with unreleased/undated projects at the top the way Moviebase lists "upcoming". */
const byNewest = (a: Credit, b: Credit) => (yearOf(b) ?? 9999) - (yearOf(a) ?? 9999);

function dedupeCredits(items: PersonCreditItem[]) {
  const byId = new Map<string, Credit>();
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
  return [...byId.values()].sort(byNewest);
}

function FilmographyCard({ item, roleLabel, index, width }: { item: PersonCreditItem; roleLabel: string; index: number; width: number }) {
  const router = useRouter();
  const kind = kindOf(item);
  const poster = IMG(item.poster_path, "w342");
  const { status } = useTracker();
  const s = status(item.id, kind === "movie" ? "movie" : "show");
  const riseStyle = useRiseIn(index);
  const [menuOpen, setMenuOpen] = useState(false);
  const year = yearOf(item);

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
            <Image source={{ uri: poster }} style={{ width: "100%", height: "100%" }} contentFit="cover" transition={120} />
          ) : (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: spacing[2] }}>
              <ThemedText variant="muted" numberOfLines={3} style={{ fontSize: 11, textAlign: "center" }}>
                {titleOf(item)}
              </ThemedText>
            </View>
          )}
          <View style={styles.filmBadgeTop}>
            <StatusBadges status={s} size="sm" />
          </View>
          {item.vote_average ? (
            <View style={styles.filmRating}>
              <Star size={10} color={colors.primary} fill={colors.primary} />
              <ThemedText style={{ fontSize: 10, fontFamily: fonts.sansSemibold }}>{item.vote_average.toFixed(1)}</ThemedText>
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
        <ThemedText numberOfLines={1} style={{ marginTop: spacing[1.5], fontSize: 13, fontFamily: fonts.sansMedium }}>
          {titleOf(item)}
        </ThemedText>
        <ThemedText variant="muted" numberOfLines={1} style={{ fontSize: 12 }}>
          {[year, roleLabel].filter(Boolean).join(" • ") || "—"}
        </ThemedText>
      </PressableScale>
    </Animated.View>
  );
}

function Biography({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const [clamped, setClamped] = useState(text.length > 420);
  return (
    <View style={{ marginTop: spacing[6] }}>
      <SectionHeader title="Biography" size="md" />
      <View style={{ paddingHorizontal: spacing[4] }}>
        <ThemedText
          variant="muted"
          style={{ fontSize: 15, lineHeight: 22 }}
          numberOfLines={expanded ? undefined : 6}
          onTextLayout={(e) => {
            if (!expanded && e.nativeEvent.lines.length >= 6) setClamped(true);
          }}
        >
          {text}
        </ThemedText>
        {clamped ? (
          <Pressable onPress={() => setExpanded((v) => !v)} hitSlop={8} style={{ alignSelf: "flex-end", marginTop: 2 }}>
            <ThemedText style={{ fontFamily: fonts.sansBold, fontSize: 13, color: colors.primary }}>
              {expanded ? "LESS" : "MORE"}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const PAGE = 30;
const COLUMNS = 3;
const GAP = spacing[3];

export default function PersonPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const personId = Number(id);
  const { width: screenWidth } = useWindowDimensions();
  const { data: person, isLoading } = useQuery({
    queryKey: ["person", personId],
    queryFn: () => getPerson(personId),
    enabled: Number.isFinite(personId),
  });
  const [role, setRole] = useState<"cast" | "crew" | null>(null);
  const [kind, setKind] = useState<"movie" | "tv" | null>(null);
  const [shown, setShown] = useState(PAGE);

  const cast = useMemo(() => dedupeCredits(person?.combined_credits?.cast ?? []), [person]);
  const crew = useMemo(() => dedupeCredits(person?.combined_credits?.crew ?? []), [person]);

  // The handful of titles people recognise them from: most-voted credits, talk shows excluded.
  const knownFor = useMemo(() => {
    const primary = person?.known_for_department === "Acting" || !crew.length ? cast : crew;
    return [...primary]
      .filter((c) => !c.genre_ids?.some((g) => g === 10767 || g === 10763))
      .sort((a, b) => (b.vote_count ?? 0) - (a.vote_count ?? 0))
      .slice(0, 12);
  }, [person, cast, crew]);

  const { isFavorite } = useFavoriteActors();
  const { add, remove } = useFavoriteActorActions();

  if (isLoading || !person) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  // Default to whichever side of the camera they mostly work on.
  const activeRole = role ?? (person.known_for_department !== "Acting" && crew.length > cast.length ? "crew" : "cast");
  const credits = activeRole === "cast" ? cast : crew;
  const movies = credits.filter((c) => kindOf(c) === "movie");
  const shows = credits.filter((c) => kindOf(c) === "tv");
  const activeKind = kind ?? (movies.length || !shows.length ? "movie" : "tv");
  const list = activeKind === "movie" ? movies : shows;
  const acting = activeRole === "cast";

  const cardWidth = (screenWidth - spacing[4] * 2 - GAP * (COLUMNS - 1)) / COLUMNS;
  const ageNow = age(person.birthday, person.deathday);
  const profile = IMG(person.profile_path, "w500");
  const favorited = isFavorite(person.id);
  const busy = add.isPending || remove.isPending;
  const toggleFavorite = () =>
    favorited
      ? remove.mutate(person.id)
      : add.mutate({ actor_id: person.id, actor_name: person.name, actor_image: person.profile_path ?? null });

  const facts = [
    person.known_for_department ? { label: "Known for", value: person.known_for_department } : null,
    person.birthday
      ? {
          label: "Born",
          value: `${prettyDate(person.birthday)}${!person.deathday && ageNow !== null ? ` (age ${ageNow})` : ""}`,
        }
      : null,
    person.deathday
      ? { label: "Died", value: `${prettyDate(person.deathday)}${ageNow !== null ? ` (aged ${ageNow})` : ""}` }
      : null,
    person.place_of_birth ? { label: "Place of birth", value: person.place_of_birth } : null,
    { label: "Credits", value: `${cast.length} acting • ${crew.length} crew` },
  ].filter((f): f is { label: string; value: string } => !!f);

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: spacing[12] }}
      scrollEventThrottle={100}
      onScroll={({ nativeEvent: { layoutMeasurement, contentOffset, contentSize } }) => {
        // Reveal the next batch of credits once you're within about a screen of the bottom.
        if (list.length > shown && contentOffset.y + layoutMeasurement.height >= contentSize.height - layoutMeasurement.height) {
          setShown((n) => Math.min(n + PAGE, list.length));
        }
      }}
    >
      <View style={styles.hero}>
        {profile ? (
          <Image source={{ uri: profile }} style={styles.profileImage} contentFit="cover" transition={150} />
        ) : (
          <View style={[styles.profileImage, styles.profileEmpty]}>
            <ThemedText variant="muted" style={{ fontSize: 44, fontFamily: fonts.sansBold }}>
              {person.name.slice(0, 1)}
            </ThemedText>
          </View>
        )}
        <ThemedText style={styles.name}>{person.name}</ThemedText>
        <View style={styles.heroActions}>
          <Button variant={favorited ? "default" : "secondary"} rounded size="sm" disabled={busy} onPress={toggleFavorite}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Heart
                size={14}
                color={favorited ? colors.primaryForeground : colors.foreground}
                fill={favorited ? colors.primaryForeground : "transparent"}
              />
              <ThemedText
                style={{ fontSize: 13, fontFamily: fonts.sansSemibold, color: favorited ? colors.primaryForeground : colors.foreground }}
              >
                {favorited ? "Favourited" : "Favourite"}
              </ThemedText>
            </View>
          </Button>
          {person.external_ids?.imdb_id ? (
            <Button
              variant="secondary"
              rounded
              size="sm"
              onPress={() => Linking.openURL(`https://www.imdb.com/name/${person.external_ids!.imdb_id}`)}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <ThemedText style={{ fontSize: 13, fontFamily: fonts.sansSemibold }}>IMDb</ThemedText>
                <ExternalLink size={13} color={colors.foreground} />
              </View>
            </Button>
          ) : null}
        </View>
      </View>

      <View style={{ paddingHorizontal: spacing[4], marginTop: spacing[5] }}>
        <FactPanel items={facts} />
      </View>

      {person.biography ? <Biography text={person.biography} /> : null}

      {knownFor.length > 3 ? (
        <View style={{ marginTop: spacing[6] }}>
          <SectionHeader title="Known for" size="md" />
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={knownFor}
            keyExtractor={(c) => `${kindOf(c)}-${c.id}`}
            contentContainerStyle={{ paddingHorizontal: spacing[4], gap: GAP }}
            renderItem={({ item, index }) => (
              <FilmographyCard item={item} index={index} width={120} roleLabel={roleOf(item, cast.includes(item))} />
            )}
          />
        </View>
      ) : null}

      <View style={{ marginTop: spacing[6] }}>
        <SectionHeader title="Filmography" size="md" />
        <View style={{ paddingHorizontal: spacing[4], gap: spacing[3] }}>
          {cast.length && crew.length ? (
            <SegmentedTabs
              stretch
              value={activeRole}
              onChange={(v) => {
                setRole(v);
                setKind(null);
                setShown(PAGE);
              }}
              options={[
                { value: "cast", label: `Acting (${cast.length})` },
                { value: "crew", label: `Crew (${crew.length})` },
              ]}
            />
          ) : null}
          {movies.length && shows.length ? (
            <SegmentedTabs
              value={activeKind}
              onChange={(v) => {
                setKind(v);
                setShown(PAGE);
              }}
              options={[
                { value: "movie", label: `Movies (${movies.length})` },
                { value: "tv", label: `TV shows (${shows.length})` },
              ]}
            />
          ) : null}
        </View>

        {!list.length ? (
          <ThemedText variant="muted" style={{ marginTop: spacing[4], paddingHorizontal: spacing[4] }}>
            Nothing to show.
          </ThemedText>
        ) : (
          <>
            <View style={styles.filmGrid}>
              {list.slice(0, shown).map((c, i) => (
                <FilmographyCard
                  key={`${kindOf(c)}-${c.id}`}
                  item={c}
                  roleLabel={roleOf(c, acting)}
                  index={i % PAGE}
                  width={cardWidth}
                />
              ))}
            </View>
            {list.length > shown ? (
              <ActivityIndicator color={colors.primary} style={{ marginTop: spacing[6] }} />
            ) : null}
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  hero: { alignItems: "center", paddingHorizontal: spacing[4], paddingTop: spacing[2] },
  profileImage: { width: 150, height: 150, borderRadius: radius.full, backgroundColor: colors.card },
  profileEmpty: { alignItems: "center", justifyContent: "center" },
  name: { fontSize: 28, lineHeight: 34, fontFamily: fonts.sansBold, textAlign: "center", marginTop: spacing[4] },
  heroActions: { flexDirection: "row", gap: spacing[2.5], marginTop: spacing[4] },
  filmGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: GAP,
    rowGap: spacing[5],
    marginTop: spacing[4],
    paddingHorizontal: spacing[4],
  },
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
