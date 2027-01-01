import { useMemo, useState } from "react";
import { useRouter } from "expo-router";
import { FlatList, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChevronRight, EyeOff, Heart, ListPlus, Plus, Trash2 } from "lucide-react-native";

import { RandomPickButton } from "@/components/random-pick-button";
import { Shimmer } from "@/components/shimmer";
import { ActionSheet, ActionSheetItem } from "@/components/ui/action-sheet";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ThemedText } from "@/components/ui/themed-text";
import { ListDeckCard } from "@/components/list-deck-card";
import { TrackerGrid } from "@/components/tracker-grid";
import { useGrid } from "@/hooks/use-layout";
import { colors, fonts, radius, spacing, TAB_BAR_CLEARANCE } from "@/constants/theme";
import { IMG } from "@/lib/tmdb";
import { toast } from "@/lib/toast";
import { useFavoriteActorActions, useFavoriteActors, type FavoriteActorRow } from "@/lib/favorites";
import { HIDDEN, WATCHED, WATCHLIST, isCustomList, useTracker, useTrackerActions, type TrackerRow } from "@/lib/tracker";

type Section = "watchlist" | "history" | "lists" | "favorites";

function WatchlistSection() {
  const { rows } = useTracker();
  const { mine, movies, shows } = useMemo(() => {
    const mine = rows.filter((r) => r.listName === WATCHLIST);
    return {
      mine,
      movies: mine.filter((r) => r.mediaType === "movie"),
      shows: mine.filter((r) => r.mediaType !== "movie"),
    };
  }, [rows]);
  const [tab, setTab] = useState<"movies" | "shows">("movies");

  return (
    <TrackerGrid
      rows={tab === "movies" ? movies : shows}
      listName={WATCHLIST}
      empty={tab === "movies" ? "No movies saved yet." : "No TV shows saved yet."}
      header={
        <View>
          <View style={styles.sectionHeader}>
            <View>
              <ThemedText variant="display" style={styles.sectionTitle}>
                Watchlist
              </ThemedText>
              <ThemedText variant="muted">
                {movies.length} movies · {shows.length} TV entries
              </ThemedText>
            </View>
            <RandomPickButton rows={mine} />
          </View>
          <View style={styles.subTabsWrap}>
            <SegmentedTabs
              value={tab}
              onChange={setTab}
              options={[
                { value: "movies", label: `Movies (${movies.length})` },
                { value: "shows", label: `TV shows (${shows.length})` },
              ]}
            />
          </View>
        </View>
      }
    />
  );
}

function HistorySection() {
  const { rows } = useTracker();
  const { mine, movies, shows, episodes } = useMemo(() => {
    const mine = rows.filter((r) => r.listName === WATCHED);
    return {
      mine,
      movies: mine.filter((r) => r.mediaType === "movie"),
      shows: mine.filter((r) => r.mediaType === "show"),
      episodes: mine.filter((r) => r.mediaType === "episode"),
    };
  }, [rows]);
  const [tab, setTab] = useState<"movies" | "shows" | "episodes">("movies");

  const rowsForTab = tab === "movies" ? movies : tab === "shows" ? shows : episodes.slice(0, 120);

  return (
    <TrackerGrid
      rows={rowsForTab}
      listName={WATCHED}
      empty="Nothing watched yet."
      header={
        <View>
          <View style={styles.sectionHeader}>
            <View>
              <ThemedText variant="display" style={styles.sectionTitle}>
                History
              </ThemedText>
              <ThemedText variant="muted">
                {movies.length} movies · {shows.length} shows · {episodes.length} episodes
              </ThemedText>
            </View>
            <RandomPickButton rows={mine} />
          </View>
          <View style={styles.subTabsWrap}>
            <SegmentedTabs
              value={tab}
              onChange={setTab}
              options={[
                { value: "movies", label: "Movies" },
                { value: "shows", label: "TV" },
                { value: "episodes", label: "Episodes" },
              ]}
            />
          </View>
        </View>
      }
    />
  );
}

function ListsSection() {
  const router = useRouter();
  const { lists, rows, isLoading } = useTracker();
  const { createList } = useTrackerActions();
  const hiddenCount = useMemo(() => rows.filter((r) => r.listName === HIDDEN).length, [rows]);
  // Poster deck per list: best-rated titles first (your rating, then TMDB's), newest added breaks ties.
  const topByList = useMemo(() => {
    const score = (r: TrackerRow) => r.userRating ?? r.tmdbRating ?? 0;
    const grouped = new Map<string, TrackerRow[]>();
    for (const r of rows) {
      // History alone is thousands of rows, and only custom lists get a deck.
      if (!isCustomList(r.listName)) continue;
      const g = grouped.get(r.listName);
      if (g) g.push(r);
      else grouped.set(r.listName, [r]);
    }
    const top = new Map<string, TrackerRow[]>();
    for (const [name, g] of grouped) {
      g.sort((a, b) => score(b) - score(a) || (b.addedAt ?? "").localeCompare(a.addedAt ?? ""));
      top.set(name, g.slice(0, 3));
    }
    return top;
  }, [rows]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");

  const create = async () => {
    const clean = name.trim();
    if (!clean) return;
    await createList(clean);
    toast.success(`List "${clean}" created`);
    setName("");
    setOpen(false);
  };

  return (
    // The library screen has no outer scroller, so this section scrolls itself.
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: TAB_BAR_CLEARANCE }}>
      <View style={styles.sectionHeader}>
        <ThemedText variant="display" style={styles.sectionTitle}>
          Your lists
        </ThemedText>
        <Button rounded size="sm" onPress={() => setOpen(true)}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing[1],
            }}
          >
            <Plus size={14} color={colors.primaryForeground} />
            <ThemedText
              style={{
                color: colors.primaryForeground,
                fontFamily: "Roboto_600SemiBold",
                fontSize: 13,
              }}
            >
              New list
            </ThemedText>
          </View>
        </Button>
      </View>

      {isLoading ? (
        <View style={{ paddingHorizontal: spacing[4], gap: spacing[3] }}>
          {Array.from({ length: 3 }).map((_, i) => (
            <Shimmer key={i} style={{ height: 96, borderRadius: radius.xl }} />
          ))}
        </View>
      ) : lists.length === 0 ? (
        <View style={styles.emptyPanel}>
          <ListPlus size={20} color={colors.mutedForeground} />
          <ThemedText variant="muted" style={{ marginTop: spacing[2] }}>
            No lists yet. Create one to get started.
          </ThemedText>
        </View>
      ) : (
        <View style={{ paddingHorizontal: spacing[4], gap: spacing[3] }}>
          {lists.map((l) => (
            <ListDeckCard
              key={l.name}
              name={l.name}
              movies={l.movies}
              shows={l.shows}
              total={l.total}
              top={topByList.get(l.name) ?? []}
              onPress={() => router.push(`/lists/${l.name}`)}
            />
          ))}
        </View>
      )}

      {hiddenCount > 0 ? (
        <Pressable style={styles.hiddenRow} onPress={() => router.push(`/lists/${HIDDEN}`)}>
          <EyeOff size={18} color={colors.mutedForeground} />
          <View style={{ flex: 1 }}>
            <ThemedText style={{ fontFamily: fonts.sansMedium }}>Hidden titles</ThemedText>
            <ThemedText variant="muted" style={{ fontSize: 12 }}>
              {hiddenCount} kept out of your feeds
            </ThemedText>
          </View>
          <ChevronRight size={18} color={colors.mutedForeground} />
        </Pressable>
      ) : null}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <ThemedText variant="display" style={{ fontSize: 20 }}>
              Create a list
            </ThemedText>
          </DialogHeader>
          <Input
            autoFocus
            placeholder="e.g. hollywood, thriller, rewatch"
            value={name}
            onChangeText={setName}
            onSubmitEditing={create}
          />
          <DialogFooter>
            <Button variant="ghost" onPress={() => setOpen(false)}>
              Cancel
            </Button>
            <Button rounded onPress={create} disabled={!name.trim()}>
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ScrollView>
  );
}

function FavoriteActorCard({ actor, width }: { actor: FavoriteActorRow; width: number }) {
  const router = useRouter();
  const { remove } = useFavoriteActorActions();
  const photo = IMG(actor.actor_image, "w342");

  return (
    <View style={{ width }}>
      <Pressable onPress={() => router.push(`/person/${actor.actor_id}`)}>
        <View style={[styles.favPoster, { width, height: width }]}>
          {photo ? (
            <Image source={{ uri: photo }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
          ) : (
            <View
              style={{
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ThemedText variant="muted">No photo</ThemedText>
            </View>
          )}
        </View>
        <Pressable style={styles.favRemove} onPress={() => remove.mutate(actor.actor_id)}>
          <Heart size={14} color={colors.foreground} fill={colors.foreground} />
        </Pressable>
        <ThemedText
          numberOfLines={1}
          style={{
            marginTop: spacing[2],
            fontSize: 14,
            fontFamily: "Roboto_500Medium",
            textAlign: "center",
          }}
        >
          {actor.actor_name}
        </ThemedText>
      </Pressable>
    </View>
  );
}

function FavoritesSection() {
  const { rows, isLoading } = useFavoriteActors();
  const { columns, itemWidth: CARD_WIDTH } = useGrid({
    minItemWidth: 100,
    minColumns: 3,
  });

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.sectionHeader}>
        <View>
          <ThemedText variant="display" style={styles.sectionTitle}>
            Favourite People
          </ThemedText>
          <ThemedText variant="muted">{rows.length} people saved</ThemedText>
        </View>
      </View>

      {isLoading ? (
        <View
          style={{
            paddingHorizontal: spacing[4],
            flexDirection: "row",
            gap: spacing[3],
            flexWrap: "wrap",
          }}
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <Shimmer
              key={i}
              style={{
                width: CARD_WIDTH,
                height: CARD_WIDTH,
                borderRadius: radius.full,
              }}
            />
          ))}
        </View>
      ) : rows.length === 0 ? (
        <View style={styles.emptyPanel}>
          <ThemedText variant="muted">No favourite people yet.</ThemedText>
        </View>
      ) : (
        <FlatList
          data={rows}
          key={columns}
          numColumns={columns}
          keyExtractor={(a) => a.id}
          columnWrapperStyle={{
            gap: spacing[3],
            paddingHorizontal: spacing[4],
          }}
          ItemSeparatorComponent={() => <View style={{ height: spacing[3] }} />}
          contentContainerStyle={{ paddingBottom: TAB_BAR_CLEARANCE }}
          renderItem={({ item }) => <FavoriteActorCard actor={item} width={CARD_WIDTH} />}
        />
      )}
    </View>
  );
}

const SECTIONS: { value: Section; label: string }[] = [
  { value: "watchlist", label: "Watchlist" },
  { value: "history", label: "History" },
  { value: "lists", label: "Lists" },
  { value: "favorites", label: "People" },
];

export default function LibraryScreen() {
  const [section, setSection] = useState<Section>("watchlist");

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={styles.topSegmentWrap}>
        <SegmentedTabs stretch value={section} onChange={setSection} options={SECTIONS} />
      </View>
      {section === "watchlist" && <WatchlistSection />}
      {section === "history" && <HistorySection />}
      {section === "lists" && <ListsSection />}
      {section === "favorites" && <FavoritesSection />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  hiddenRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    marginHorizontal: spacing[4],
    marginTop: spacing[4],
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
  },
  topSegmentWrap: {
    paddingHorizontal: spacing[4],
    paddingTop: spacing[3],
    paddingBottom: spacing[5],
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing[4],
    marginBottom: spacing[4],
  },
  sectionTitle: { fontFamily: fonts.sansBold, fontSize: 26, marginBottom: 2 },
  subTabsWrap: { paddingHorizontal: spacing[4], marginBottom: spacing[4] },
  emptyPanel: {
    alignItems: "center",
    paddingVertical: spacing[16],
    marginHorizontal: spacing[4],
    borderRadius: radius["2xl"],
    backgroundColor: colors.surface,
  },
  favPoster: {
    borderRadius: radius.full,
    overflow: "hidden",
    backgroundColor: colors.card,
  },
  favRemove: {
    position: "absolute",
    right: spacing[2],
    top: spacing[2],
    width: 26,
    height: 26,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(21,25,31,0.85)",
  },
});
