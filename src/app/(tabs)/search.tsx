import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { ActivityIndicator, FlatList, StyleSheet, useWindowDimensions, View, type TextInput } from "react-native";

type TextInputRef = React.ComponentRef<typeof TextInput>;
import { SafeAreaView } from "react-native-safe-area-context";
import { SearchX, Search as SearchIcon } from "lucide-react-native";

import { MediaCard, MediaCardSkeleton, PersonCard } from "@/components/media-card";
import { Input } from "@/components/ui/input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, spacing, TAB_BAR_CLEARANCE } from "@/constants/theme";
import { searchPage, type SearchScope } from "@/lib/tmdb";


const COLUMNS = 3;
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
  const { width } = useWindowDimensions();
  const CARD_WIDTH = (width - spacing[4] * 2 - GAP * (COLUMNS - 1)) / COLUMNS;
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
          numColumns={COLUMNS}
          keyExtractor={(_, i) => `s-${i}`}
          columnWrapperStyle={{ gap: GAP, paddingHorizontal: spacing[4] }}
          ItemSeparatorComponent={() => <View style={{ height: spacing[5] }} />}
          renderItem={() => <MediaCardSkeleton width={CARD_WIDTH} />}
        />
      ) : (
        <FlatList
          data={results}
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
            ) : undefined
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing[4], paddingTop: spacing[3], paddingBottom: spacing[4] },
  title: { fontFamily: fonts.sansBold, fontSize: 30, marginBottom: spacing[4] },
  inputWrap: { position: "relative", justifyContent: "center" },
  inputIcon: { position: "absolute", left: spacing[5], zIndex: 1 },
  input: { paddingLeft: spacing[12], height: 52, fontSize: 16 },
  empty: { alignItems: "center", paddingVertical: spacing[16] },
});
