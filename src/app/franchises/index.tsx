import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, View } from "react-native";
import { Search as SearchIcon } from "lucide-react-native";

import { FranchiseCard, useFeaturedFranchises } from "@/components/franchise-card";
import { Shimmer } from "@/components/shimmer";
import { Input } from "@/components/ui/input";
import { ThemedText } from "@/components/ui/themed-text";
import { useGrid } from "@/hooks/use-layout";
import { colors, fonts, radius, spacing } from "@/constants/theme";

export default function FranchisesPage() {
  const { data, isLoading, hasNextPage, isFetchingNextPage, fetchNextPage } = useFeaturedFranchises();
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();

  // The API has no search, so while filtering, pull in the remaining pages (there are only ~150).
  useEffect(() => {
    if (query && hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [query, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const all = useMemo(() => data?.pages.flatMap((p) => p.results) ?? [], [data]);
  const shown = query
    ? all.filter(
        (f) => f.name.toLowerCase().includes(query) || f.parts.some((p) => (p.title ?? p.name ?? "").toLowerCase().includes(query)),
      )
    : all;
  const total = data?.pages[0]?.total_results;
  const { columns, itemWidth: cardWidth } = useGrid({ minItemWidth: 340, gap: spacing[4] });

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      data={isLoading ? [] : shown}
      key={columns}
      numColumns={columns}
      columnWrapperStyle={columns > 1 ? { gap: spacing[4], paddingHorizontal: spacing[4] } : undefined}
      keyExtractor={(f) => String(f.id)}
      contentContainerStyle={{ paddingBottom: spacing[12], gap: spacing[4] }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      onEndReachedThreshold={0.8}
      onEndReached={() => {
        if (hasNextPage && !isFetchingNextPage) fetchNextPage();
      }}
      ListHeaderComponent={
        <View style={styles.header}>
          <ThemedText variant="eyebrow" style={{ color: colors.primary }}>
            Browse
          </ThemedText>
          <ThemedText style={styles.title}>Franchises</ThemedText>
          <ThemedText variant="muted">
            Cinematic universes and long-running sagas{total ? ` • ${total} collections` : ""}.
          </ThemedText>
          <View style={styles.inputWrap}>
            <SearchIcon size={20} color={colors.mutedForeground} style={styles.inputIcon} />
            <Input value={q} onChangeText={setQ} placeholder="Search franchises or titles" style={styles.input} />
          </View>
        </View>
      }
      renderItem={({ item }) => (
        <View style={columns > 1 ? undefined : { paddingHorizontal: spacing[4] }}>
          <FranchiseCard franchise={item} width={cardWidth} />
        </View>
      )}
      ListEmptyComponent={
        isLoading ? (
          <View style={{ gap: spacing[4], paddingHorizontal: spacing[4] }}>
            {[0, 1, 2].map((i) => (
              <Shimmer key={i} style={{ height: cardWidth * 0.5625, borderRadius: radius.xl }} />
            ))}
          </View>
        ) : isFetchingNextPage ? undefined : (
          <ThemedText variant="muted" style={styles.empty}>
            No franchises match "{q.trim()}".
          </ThemedText>
        )
      }
      ListFooterComponent={
        isFetchingNextPage ? <ActivityIndicator color={colors.primary} style={{ marginTop: spacing[4] }} /> : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing[4], paddingTop: spacing[2] },
  title: { fontSize: 30, lineHeight: 36, fontFamily: fonts.sansBold },
  inputWrap: { position: "relative", justifyContent: "center", marginTop: spacing[4] },
  inputIcon: { position: "absolute", left: spacing[5], zIndex: 1 },
  input: { paddingLeft: spacing[12], height: 52, fontSize: 16 },
  empty: { textAlign: "center", padding: spacing[10] },
});
