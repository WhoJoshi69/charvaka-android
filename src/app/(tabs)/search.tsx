import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { ActivityIndicator, FlatList, StyleSheet, View, type TextInput } from "react-native";

type TextInputRef = React.ComponentRef<typeof TextInput>;
import { SafeAreaView } from "react-native-safe-area-context";
import { CalendarDays, ListVideo, ChevronRight, Clapperboard, Building2, SearchX, Search as SearchIcon } from "lucide-react-native";

import { CharvakaMark } from "@/components/charvaka-mark";
import { MediaCard, MediaCardSkeleton, PersonCard } from "@/components/media-card";
import { Input } from "@/components/ui/input";
import { PressableScale } from "@/components/ui/pressable-scale";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ThemedText } from "@/components/ui/themed-text";
import { POSTER_MIN_WIDTH, useGrid } from "@/hooks/use-layout";
import { colors, fonts, radius, spacing, TAB_BAR_CLEARANCE } from "@/constants/theme";
import { searchPage, type SearchScope } from "@/lib/tmdb";


const GAP = spacing[3];

export default function SearchScreen() {
  const [q, setQ] = useState("");
  const [scope, setScope] = useState<SearchScope>("multi");
  // Wait for a pause in typing so every keystroke doesn't fire a request.
  const [term, setTerm] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), q.trim() ? 300 : 0);
    return () => clearTimeout(t);
  }, [q]);
  const inputRef = useRef<TextInputRef>(null);
  // Not autoFocus: the tab pager pre-renders neighbouring tabs, which would pop the keyboard
  // on launch. Focus only when the user actually lands on Search with nothing typed.
  useFocusEffect(
    useCallback(() => {
      if (q) return;
      const t = setTimeout(() => inputRef.current?.focus(), 250);
      return () => clearTimeout(t);
    }, [q]),
  );
  const { columns: COLUMNS, itemWidth: CARD_WIDTH } = useGrid({ minItemWidth: POSTER_MIN_WIDTH, gap: GAP, minColumns: 3 });
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ["search", scope, term],
    queryFn: ({ pageParam }) => searchPage(scope, term, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.total_pages ? last.page + 1 : undefined),
    enabled: term.length > 0,
    staleTime: 3e5,
  });

  const results = useMemo(() => {
    // Pages can overlap when TMDB's ranking shifts between requests; drop repeats.
    const seen = new Set<string>();
    return (data?.pages ?? [])
      .flatMap((p) => p.results)
      .filter((r) => {
        if (r.media_type !== "movie" && r.media_type !== "tv" && r.media_type !== "person") return false;
        const key = `${r.media_type}-${r.id}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }, [data]);
  const total = data?.pages[0]?.total_results ?? 0;
  const searching = (isLoading && term.length > 0) || (q.trim() !== term && q.trim().length > 0 && !data);

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={styles.header}>
        <ThemedText style={styles.title}>Search</ThemedText>
        <View style={styles.inputWrap}>
          <SearchIcon size={20} color={colors.mutedForeground} style={styles.inputIcon} />
          <Input
            value={q}
            onChangeText={setQ}
            placeholder="Movies, shows and people"
            style={styles.input}
            ref={inputRef}
          />
        </View>
        {q ? (
          <>
            <View style={{ marginTop: spacing[3] }}>
              <SegmentedTabs
                stretch
                value={scope}
                onChange={setScope}
                options={[
                  { value: "multi", label: "All" },
                  { value: "movie", label: "Movies" },
                  { value: "tv", label: "TV" },
                  { value: "person", label: "People" },
                ]}
              />
            </View>
            <ThemedText variant="muted" style={{ marginTop: spacing[3], marginLeft: spacing[1] }}>
              {searching ? "Searching…" : `${total.toLocaleString()} results`}
            </ThemedText>
          </>
        ) : null}
      </View>

      {searching ? (
        <FlatList
          data={Array.from({ length: 8 })}
          key={COLUMNS}
      numColumns={COLUMNS}
          keyExtractor={(_, i) => `s-${i}`}
          columnWrapperStyle={{ gap: GAP, paddingHorizontal: spacing[4] }}
          ItemSeparatorComponent={() => <View style={{ height: spacing[5] }} />}
          renderItem={() => <MediaCardSkeleton width={CARD_WIDTH} />}
        />
      ) : (
        <FlatList
          data={results}
          key={COLUMNS}
      numColumns={COLUMNS}
          keyExtractor={(item, i) => `${item.id}-${i}`}
          columnWrapperStyle={{ gap: GAP, paddingHorizontal: spacing[4] }}
          ItemSeparatorComponent={() => <View style={{ height: spacing[5] }} />}
          contentContainerStyle={{ paddingBottom: TAB_BAR_CLEARANCE }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onEndReachedThreshold={0.6}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) fetchNextPage();
          }}
          ListFooterComponent={
            isFetchingNextPage ? (
              <ActivityIndicator color={colors.primary} style={{ marginTop: spacing[6] }} />
            ) : undefined
          }
          renderItem={({ item, index }) =>
            item.media_type === "person" ? (
              <PersonCard item={item} index={index} width={CARD_WIDTH} />
            ) : (
              <MediaCard item={item} index={index} width={CARD_WIDTH} />
            )
          }
          ListEmptyComponent={
            term ? (
              <View style={styles.empty}>
                <SearchX size={22} color={colors.mutedForeground} />
                <ThemedText variant="muted" style={{ marginTop: spacing[2] }}>
                  No matches for "{term}".
                </ThemedText>
              </View>
            ) : q.trim() ? undefined : (
              <DiscoverLinks />
            )
          }
        />
      )}
    </SafeAreaView>
  );
}

const DISCOVER = [
  { href: "/franchises", label: "Franchises", hint: "Sagas and cinematic universes", Icon: Clapperboard },
  { href: "/studios", label: "Studios & networks", hint: "Everything from one studio", Icon: Building2 },
  { href: "/letterboxd", label: "Letterboxd lists", hint: "Open and track any public list", Icon: ListVideo },
  { href: "/releases", label: "Releases", hint: "What's out each day", Icon: CalendarDays },
] as const;

/** Shown while the search box is empty: AI picks plus the browse pages. */
function DiscoverLinks() {
  const router = useRouter();
  return (
    <View style={{ paddingHorizontal: spacing[4], gap: spacing[3] }}>
      <PressableScale scaleTo={0.98} onPress={() => router.push("/ai")} style={styles.aiCard}>
        <View style={styles.aiIcon}>
          <CharvakaMark size={28} />
        </View>
        <View style={{ flex: 1 }}>
          <ThemedText style={{ fontSize: 17, fontFamily: fonts.sansBold }}>Charvaka AI</ThemedText>
          <ThemedText variant="muted" style={{ fontSize: 13, marginTop: 2 }}>
            Search by theme, mood or trope, or find titles like one you love
          </ThemedText>
        </View>
        <ChevronRight size={20} color={colors.mutedForeground} />
      </PressableScale>
      <ThemedText variant="eyebrow" style={{ marginTop: spacing[3], marginLeft: spacing[1] }}>
        Browse
      </ThemedText>
      <View style={styles.browseList}>
        {DISCOVER.map(({ href, label, hint, Icon }, i) => (
          <PressableScale
            key={href}
            scaleTo={0.98}
            onPress={() => router.push(href)}
            style={[styles.browseRow, i > 0 && styles.browseBorder]}
          >
            <Icon size={20} color={colors.foreground} />
            <View style={{ flex: 1 }}>
              <ThemedText style={{ fontSize: 15, fontFamily: fonts.sansMedium }}>{label}</ThemedText>
              <ThemedText variant="muted" style={{ fontSize: 13 }}>
                {hint}
              </ThemedText>
            </View>
            <ChevronRight size={18} color={colors.mutedForeground} />
          </PressableScale>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing[4], paddingTop: spacing[3], paddingBottom: spacing[4] },
  title: { fontFamily: fonts.sansBold, fontSize: 30, marginBottom: spacing[4] },
  inputWrap: { position: "relative", justifyContent: "center" },
  inputIcon: { position: "absolute", left: spacing[5], zIndex: 1 },
  input: { paddingLeft: spacing[12], height: 52, fontSize: 16 },
  empty: { alignItems: "center", paddingVertical: spacing[16] },
  aiCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    padding: spacing[4],
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: "rgba(251,138,44,0.35)",
  },
  aiIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: "rgba(251,138,44,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  browseList: { borderRadius: radius.xl, backgroundColor: colors.surface, overflow: "hidden" },
  browseRow: { flexDirection: "row", alignItems: "center", gap: spacing[3], paddingHorizontal: spacing[4], paddingVertical: spacing[3] },
  browseBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});
