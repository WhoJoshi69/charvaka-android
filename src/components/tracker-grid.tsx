import { memo, useEffect, useMemo, useState } from "react";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { Check, ChevronDown, RotateCcw, Trash2 } from "lucide-react-native";

import { MediaCard, MediaCardSkeleton } from "@/components/media-card";
import { ActionSheet, ActionSheetItem } from "@/components/ui/action-sheet";
import { Button } from "@/components/ui/button";
import { ThemedText } from "@/components/ui/themed-text";
import { POSTER_MIN_WIDTH, useGrid } from "@/hooks/use-layout";
import { colors, radius, spacing, TAB_BAR_CLEARANCE } from "@/constants/theme";
import { getCardItem, type TmdbItem } from "@/lib/tmdb";
import { haptics } from "@/lib/haptics";
import { useTrackerActions, type TrackerRow } from "@/lib/tracker";

export function useRowItem(row: TrackerRow) {
  const kind = row.mediaType === "movie" ? "movie" : "tv";
  const id = row.mediaType === "episode" ? (row.tmdbShowId ?? row.tmdbId) : row.tmdbId;
  // A slim card payload, not the full detail page: long lists fetch hundreds of these.
  return useQuery({
    queryKey: ["card", kind, id],
    queryFn: () => getCardItem(kind, id),
    staleTime: Infinity,
    retry: 1,
  });
}

function daysUntil(releaseDate: string | null) {
  if (!releaseDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(releaseDate);
  target.setHours(0, 0, 0, 0);
  const diff = Math.round((target.getTime() - today.getTime()) / 864e5);
  return diff > 0 ? diff : null;
}

export const TrackerCard = memo(function TrackerCard({
  row,
  listName,
  width,
  removable = true,
}: {
  row: TrackerRow;
  listName: string;
  width: number;
  removable?: boolean;
}) {
  const { data, isLoading } = useRowItem(row);
  const { remove } = useTrackerActions();
  const kind = row.mediaType === "movie" ? "movie" : "tv";
  const daysToGo = daysUntil(row.releaseDate);

  if (isLoading) return <MediaCardSkeleton width={width} />;
  if (!data)
    return (
      <View style={[styles.fallback, { width, height: width * 1.5 }]}>
        <ThemedText variant="muted" style={{ textAlign: "center" }}>
          {row.title}
        </ThemedText>
      </View>
    );

  return (
    <View>
      <MediaCard item={data as TmdbItem} kind={kind} width={width} />
      {row.mediaType === "episode" ? (
        <View style={styles.episodeBadge}>
          <ThemedText style={styles.episodeBadgeText}>
            S{row.seasonNumber}E{row.episodeNumber}
          </ThemedText>
        </View>
      ) : null}
      {daysToGo ? (
        <View style={styles.daysBadge}>
          <ThemedText style={styles.daysNumber}>{daysToGo}</ThemedText>
          <ThemedText style={styles.daysLabel}>Days</ThemedText>
        </View>
      ) : null}
      {removable ? (
        <Pressable
          style={[styles.removeButton, { top: width * 1.5 - 42 }]}
          onPress={() => remove.mutate({ listName, tmdbId: row.tmdbId, mediaType: row.mediaType ?? undefined })}
        >
          <Trash2 size={15} color={colors.foreground} />
        </Pressable>
      ) : null}
    </View>
  );
});

const PAGE_SIZE = 24;

// Plain comparison: localeCompare is slow on Android, and these run over thousands of rows.
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

const SORT_OPTIONS = [
  { value: "added-desc", label: "Recently added" },
  { value: "added-asc", label: "Oldest added" },
  { value: "title-asc", label: "Title (A–Z)" },
  { value: "title-desc", label: "Title (Z–A)" },
  { value: "release-desc", label: "Release date (newest)" },
  { value: "release-asc", label: "Release date (oldest)" },
  { value: "rating-desc", label: "Rating (highest)" },
  { value: "rating-asc", label: "Rating (lowest)" },
] as const;

type SortValue = (typeof SORT_OPTIONS)[number]["value"];

const RELEASE_OPTIONS = [
  { value: "all", label: "All" },
  { value: "released", label: "Released" },
  { value: "unreleased", label: "Unreleased" },
] as const;

function isReleased(row: TrackerRow) {
  if (!row.releaseDate) return true;
  return new Date(row.releaseDate).getTime() <= Date.now();
}

export function TrackerGrid({
  rows,
  listName,
  empty,
  header,
}: {
  rows: TrackerRow[];
  listName: string;
  empty?: string;
  /** Scrolls with the grid. The grid must be the page's only scroller: inside a ScrollView it
   *  can't virtualise, and every poster in the list would load at once. */
  header?: React.ReactElement;
}) {
  const router = useRouter();
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [releaseFilter, setReleaseFilter] = useState<(typeof RELEASE_OPTIONS)[number]["value"]>("all");
  const [sort, setSort] = useState<SortValue>("added-desc");
  const [sortSheetOpen, setSortSheetOpen] = useState(false);
  const [releaseSheetOpen, setReleaseSheetOpen] = useState(false);

  const { columns: numColumns, itemWidth: cardWidth, gap } = useGrid({ minItemWidth: POSTER_MIN_WIDTH, minColumns: 3 });

  const filteredRows = useMemo(() => {
    if (releaseFilter === "released") return rows.filter((row) => isReleased(row));
    if (releaseFilter === "unreleased") return rows.filter((row) => !isReleased(row));
    return rows;
  }, [rows, releaseFilter]);

  const sortedRows = useMemo(() => {
    const out = [...filteredRows];
    const rating = (row: TrackerRow) => row.tmdbRating ?? 0;
    const release = (row: TrackerRow) => row.releaseDate ?? "";
    const title = (row: TrackerRow) => (row.title ?? "").toLowerCase();

    switch (sort) {
      case "added-asc":
        out.sort((a, b) => compare(a.addedAt ?? "", b.addedAt ?? ""));
        break;
      case "title-asc":
        out.sort((a, b) => title(a).localeCompare(title(b)));
        break;
      case "title-desc":
        out.sort((a, b) => title(b).localeCompare(title(a)));
        break;
      case "release-desc":
        out.sort((a, b) => compare(release(b), release(a)));
        break;
      case "release-asc":
        out.sort((a, b) => compare(release(a), release(b)));
        break;
      case "rating-desc":
        out.sort((a, b) => rating(b) - rating(a));
        break;
      case "rating-asc":
        out.sort((a, b) => rating(a) - rating(b));
        break;
      case "added-desc":
      default:
        out.sort((a, b) => compare(b.addedAt ?? "", a.addedAt ?? ""));
        break;
    }
    return out;
  }, [filteredRows, sort]);

  // Start from the top of the list again whenever the filters change.
  useEffect(() => setVisibleCount(PAGE_SIZE), [releaseFilter, sort]);

  const filtersActive = releaseFilter !== "all" || sort !== "added-desc";
  const resetFilters = () => {
    haptics.select();
    setReleaseFilter("all");
    setSort("added-desc");
  };

  if (!rows.length)
    return (
      <View style={{ flex: 1 }}>
        {header}
        <View style={styles.emptyPanel}>
          <ThemedText variant="muted" style={{ textAlign: "center" }}>
            {empty ?? "Nothing here yet."}
          </ThemedText>
          <Button variant="secondary" rounded onPress={() => router.push("/")}>
            Discover something to add
          </Button>
        </View>
      </View>
    );

  const visibleRows = sortedRows.slice(0, visibleCount);
  const currentSortLabel = SORT_OPTIONS.find((o) => o.value === sort)?.label;
  const currentReleaseLabel = RELEASE_OPTIONS.find((o) => o.value === releaseFilter)?.label;

  const toolbar = (
    <View style={styles.toolbar}>
      <Pressable
        style={[styles.filterChip, releaseFilter !== "all" && styles.filterChipActive]}
        onPress={() => setReleaseSheetOpen(true)}
      >
        <ThemedText style={[styles.filterChipText, releaseFilter !== "all" && styles.filterChipTextActive]}>
          {currentReleaseLabel}
        </ThemedText>
        <ChevronDown size={14} color={releaseFilter !== "all" ? colors.primaryMutedForeground : colors.mutedForeground} />
      </Pressable>
      <Pressable
        style={[styles.filterChip, sort !== "added-desc" && styles.filterChipActive]}
        onPress={() => setSortSheetOpen(true)}
      >
        <ThemedText
          style={[styles.filterChipText, sort !== "added-desc" && styles.filterChipTextActive, { flexShrink: 1 }]}
          numberOfLines={1}
        >
          {currentSortLabel}
        </ThemedText>
        <ChevronDown size={14} color={sort !== "added-desc" ? colors.primaryMutedForeground : colors.mutedForeground} />
      </Pressable>
      {filtersActive ? (
        <Pressable style={styles.resetChip} onPress={resetFilters} hitSlop={6} accessibilityLabel="Reset filters">
          <RotateCcw size={14} color={colors.primary} />
          <ThemedText style={styles.resetText}>Reset</ThemedText>
        </Pressable>
      ) : null}
      <ThemedText variant="muted" style={styles.counter}>
        {sortedRows.length} of {rows.length}
      </ThemedText>
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={visibleRows}
        key={numColumns}
        numColumns={numColumns}
        keyExtractor={(row) => `${row.listName}-${row.tmdbId}-${row.mediaType}`}
        columnWrapperStyle={{ gap, paddingHorizontal: spacing[4] }}
        ItemSeparatorComponent={() => <View style={{ height: gap }} />}
        contentContainerStyle={{ paddingBottom: TAB_BAR_CLEARANCE }}
        ListHeaderComponent={
          <>
            {header}
            {toolbar}
          </>
        }
        ListEmptyComponent={
          <View style={styles.emptyPanel}>
            <ThemedText variant="muted">No titles match these filters.</ThemedText>
            <Button variant="secondary" rounded onPress={resetFilters}>
              Reset filters
            </Button>
          </View>
        }
        // Keep only a few screens of cards mounted so long lists don't pile up images in memory.
        initialNumToRender={numColumns * 4}
        maxToRenderPerBatch={numColumns * 2}
        windowSize={5}
        removeClippedSubviews
        onEndReachedThreshold={0.6}
        onEndReached={() => setVisibleCount((c) => Math.min(c + PAGE_SIZE, sortedRows.length))}
        renderItem={({ item }) => <TrackerCard row={item} listName={listName} width={cardWidth} />}
      />

      <ActionSheet open={releaseSheetOpen} onOpenChange={setReleaseSheetOpen}>
        {RELEASE_OPTIONS.map((o) => (
          <ActionSheetItem
            key={o.value}
            onPress={() => {
              setReleaseFilter(o.value);
              setReleaseSheetOpen(false);
            }}
          >
            <ThemedText style={{ flex: 1 }}>{o.label}</ThemedText>
            {o.value === releaseFilter ? <Check size={18} color={colors.primary} /> : null}
          </ActionSheetItem>
        ))}
      </ActionSheet>

      <ActionSheet open={sortSheetOpen} onOpenChange={setSortSheetOpen}>
        {SORT_OPTIONS.map((o) => (
          <ActionSheetItem
            key={o.value}
            onPress={() => {
              setSort(o.value);
              setSortSheetOpen(false);
            }}
          >
            <ThemedText style={{ flex: 1 }}>{o.label}</ThemedText>
            {o.value === sort ? <Check size={18} color={colors.primary} /> : null}
          </ActionSheetItem>
        ))}
      </ActionSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
    paddingHorizontal: spacing[4],
    marginBottom: spacing[4],
  },
  filterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: radius.full,
    backgroundColor: colors.card,
    paddingLeft: spacing[4],
    paddingRight: spacing[3],
    paddingVertical: spacing[2],
    maxWidth: 170,
  },
  filterChipActive: { backgroundColor: colors.primaryMuted },
  filterChipText: { fontSize: 14, fontFamily: "Roboto_500Medium" },
  filterChipTextActive: { color: colors.primaryMutedForeground },
  resetChip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: spacing[1] },
  resetText: { fontSize: 14, fontFamily: "Roboto_500Medium", color: colors.primary },
  counter: { marginLeft: "auto", fontSize: 14 },
  emptyPanel: {
    alignItems: "center",
    gap: spacing[3],
    paddingVertical: spacing[16],
    paddingHorizontal: spacing[6],
    marginHorizontal: spacing[4],
    borderRadius: radius["2xl"],
    backgroundColor: colors.surface,
  },
  fallback: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    padding: spacing[3],
  },
  episodeBadge: {
    position: "absolute",
    left: spacing[2],
    top: spacing[2],
    backgroundColor: "rgba(21,25,31,0.8)",
    borderRadius: radius.md,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  episodeBadgeText: { fontSize: 12, fontFamily: "Roboto_700Bold", color: colors.primary },
  daysBadge: {
    position: "absolute",
    left: spacing[2],
    top: 38,
    flexDirection: "row",
    alignItems: "baseline",
    gap: 3,
    backgroundColor: "rgba(21,25,31,0.85)",
    borderRadius: radius.md,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  daysNumber: { fontSize: 13, fontFamily: "Roboto_700Bold", color: colors.primary },
  daysLabel: { fontSize: 12, fontFamily: "Roboto_500Medium", color: colors.primary },
  removeButton: {
    position: "absolute",
    left: spacing[2],
    width: 34,
    height: 34,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(21,25,31,0.6)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
  },
});
