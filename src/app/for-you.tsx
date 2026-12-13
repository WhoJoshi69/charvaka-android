import { useMemo, useState } from "react";
import { useRouter } from "expo-router";
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from "react-native";
import { Check, ChevronDown, Heart } from "lucide-react-native";

import { MediaCard, MediaCardSkeleton } from "@/components/media-card";
import { ActionSheet, ActionSheetItem } from "@/components/ui/action-sheet";
import { Button } from "@/components/ui/button";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ThemedText } from "@/components/ui/themed-text";
import { POSTER_MIN_WIDTH, useGrid } from "@/hooks/use-layout";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { isReleased, useForYou, type ForYouItem } from "@/lib/for-you";
import { dateOf, titleOf, type MediaKind } from "@/lib/tmdb";

const GAP = spacing[3];

const SORTS = [
  { value: "release-desc", label: "Newest first" },
  { value: "release-asc", label: "Soonest / oldest first" },
  { value: "rating-desc", label: "Rating (highest)" },
  { value: "popular", label: "Most popular" },
  { value: "title-asc", label: "Title (A–Z)" },
] as const;
type Sort = (typeof SORTS)[number]["value"];

const people = (names: string[]) => (names.length > 2 ? `${names.slice(0, 2).join(", ")} +${names.length - 2}` : names.join(", "));

export default function ForYouPage() {
  const router = useRouter();
  const { columns: COLUMNS, itemWidth: cardWidth } = useGrid({ minItemWidth: POSTER_MIN_WIDTH, gap: GAP, minColumns: 3 });
  const { items, hasFavourites, isLoading, isFetching, refresh } = useForYou();
  const [kind, setKind] = useState<MediaKind>("movie");
  const [when, setWhen] = useState<"released" | "upcoming">("released");
  const [sortChoice, setSortChoice] = useState<Sort | null>(null);
  const [sortOpen, setSortOpen] = useState(false);

  // Released titles read best newest-first; upcoming ones soonest-first.
  const sort: Sort = sortChoice ?? (when === "released" ? "release-desc" : "release-asc");

  const counts = useMemo(() => {
    const ofKind = (k: MediaKind) => items.filter((i) => i.kind === k);
    return { movie: ofKind("movie").length, tv: ofKind("tv").length };
  }, [items]);

  const list = useMemo(() => {
    const out = items.filter((i) => i.kind === kind && (when === "released" ? isReleased(i) : !isReleased(i)));
    const date = (i: ForYouItem) => dateOf(i) || "9999";
    const cmp: Record<Sort, (a: ForYouItem, b: ForYouItem) => number> = {
      "release-desc": (a, b) => date(b).localeCompare(date(a)),
      "release-asc": (a, b) => date(a).localeCompare(date(b)),
      "rating-desc": (a, b) => (b.vote_average ?? 0) - (a.vote_average ?? 0),
      popular: (a, b) => (b.vote_count ?? 0) - (a.vote_count ?? 0),
      "title-asc": (a, b) => titleOf(a).localeCompare(titleOf(b)),
    };
    return out.sort(cmp[sort]);
  }, [items, kind, when, sort]);

  const header = (
    <View style={styles.header}>
      <ThemedText variant="eyebrow" style={{ color: colors.primary }}>
        For you
      </ThemedText>
      <ThemedText style={styles.title}>From your favourites</ThemedText>
      <ThemedText variant="muted">New movies and shows from people you follow that aren't in any of your lists yet.</ThemedText>
      {hasFavourites ? (
        <View style={{ gap: spacing[3], marginTop: spacing[4] }}>
          <SegmentedTabs
            stretch
            value={kind}
            onChange={setKind}
            options={[
              { value: "movie", label: `Movies${isLoading ? "" : ` (${counts.movie})`}` },
              { value: "tv", label: `TV shows${isLoading ? "" : ` (${counts.tv})`}` },
            ]}
          />
          <View style={styles.toolbar}>
            <SegmentedTabs
              value={when}
              onChange={(v) => {
                setWhen(v);
                setSortChoice(null);
              }}
              options={[
                { value: "released", label: "Released" },
                { value: "upcoming", label: "Upcoming" },
              ]}
            />
            <Pressable style={styles.sortChip} onPress={() => setSortOpen(true)}>
              <ThemedText numberOfLines={1} style={styles.sortText}>
                {SORTS.find((s) => s.value === sort)?.label}
              </ThemedText>
              <ChevronDown size={14} color={colors.mutedForeground} />
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );

  if (!isLoading && !hasFavourites) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        {header}
        <View style={styles.emptyPanel}>
          <Heart size={22} color={colors.mutedForeground} />
          <ThemedText variant="muted" style={{ textAlign: "center" }}>
            No favourite people yet. Tap ♥ on anyone in a cast list to follow their new work here.
          </ThemedText>
          <Button variant="secondary" rounded onPress={() => router.push("/library")}>
            Go to your library
          </Button>
        </View>
      </View>
    );
  }

  return (
    <>
      <FlatList
        style={{ backgroundColor: colors.background }}
        data={isLoading ? [] : list}
        key={`${kind}-${when}-${COLUMNS}`}
      numColumns={COLUMNS}
        keyExtractor={(i) => `${i.kind}-${i.id}`}
        columnWrapperStyle={{ gap: GAP, paddingHorizontal: spacing[4] }}
        ItemSeparatorComponent={() => <View style={{ height: spacing[5] }} />}
        contentContainerStyle={{ paddingBottom: spacing[12] }}
        ListHeaderComponent={header}
        initialNumToRender={12}
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading}
            onRefresh={() => {
              refresh();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surface}
          />
        }
        renderItem={({ item, index }) => (
          <MediaCard item={item} kind={item.kind} index={index % 18} width={cardWidth} subtitle={people(item.favouriteNames)} />
        )}
        ListEmptyComponent={
          isLoading ? (
            <View style={styles.skeletonGrid}>
              {Array.from({ length: 9 }).map((_, i) => (
                <MediaCardSkeleton key={i} width={cardWidth} />
              ))}
            </View>
          ) : (
            <ThemedText variant="muted" style={styles.empty}>
              Nothing {when === "released" ? "released" : "upcoming"} here right now.
            </ThemedText>
          )
        }
      />
      <ActionSheet open={sortOpen} onOpenChange={setSortOpen}>
        {SORTS.map((o) => (
          <ActionSheetItem
            key={o.value}
            onPress={() => {
              setSortChoice(o.value);
              setSortOpen(false);
            }}
          >
            <ThemedText style={{ flex: 1 }}>{o.label}</ThemedText>
            {o.value === sort ? <Check size={18} color={colors.primary} /> : null}
          </ActionSheetItem>
        ))}
      </ActionSheet>
    </>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing[4], paddingTop: spacing[2], paddingBottom: spacing[5] },
  title: { fontSize: 30, lineHeight: 36, fontFamily: fonts.sansBold },
  toolbar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing[2] },
  sortChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexShrink: 1,
    borderRadius: radius.full,
    backgroundColor: colors.card,
    paddingLeft: spacing[4],
    paddingRight: spacing[3],
    paddingVertical: spacing[2],
  },
  sortText: { fontSize: 14, fontFamily: fonts.sansMedium, flexShrink: 1 },
  skeletonGrid: { flexDirection: "row", flexWrap: "wrap", gap: GAP, paddingHorizontal: spacing[4] },
  empty: { textAlign: "center", padding: spacing[10] },
  emptyPanel: {
    alignItems: "center",
    gap: spacing[3],
    marginHorizontal: spacing[4],
    paddingVertical: spacing[12],
    paddingHorizontal: spacing[6],
    borderRadius: radius["2xl"],
    backgroundColor: colors.surface,
  },
});
