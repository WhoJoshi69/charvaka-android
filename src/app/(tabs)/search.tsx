import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FlatList, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SearchX, Search as SearchIcon } from "lucide-react-native";

import { MediaCard, MediaCardSkeleton, PersonCard } from "@/components/media-card";
import { Input } from "@/components/ui/input";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, spacing } from "@/constants/theme";
import { searchMulti } from "@/lib/tmdb";

const CARD_WIDTH = 150;

export default function SearchScreen() {
  const [q, setQ] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["search", q],
    queryFn: () => searchMulti(q),
    enabled: q.length > 0,
    staleTime: 3e5,
  });

  const results = (data?.results ?? []).filter(
    (r) => r.media_type === "movie" || r.media_type === "tv" || r.media_type === "person",
  );

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={styles.header}>
        <ThemedText variant="eyebrow">Search</ThemedText>
        <ThemedText variant="display" style={styles.title}>
          Find something
        </ThemedText>
        <View style={styles.inputWrap}>
          <SearchIcon size={16} color={colors.mutedForeground} style={styles.inputIcon} />
          <Input
            value={q}
            onChangeText={setQ}
            placeholder="Search movies & shows"
            style={styles.input}
            autoFocus
          />
        </View>
        {q ? (
          <ThemedText variant="muted" style={{ marginTop: spacing[2] }}>
            {isLoading ? "Searching…" : `${results.length} results`}
          </ThemedText>
        ) : null}
      </View>

      {isLoading ? (
        <FlatList
          data={Array.from({ length: 8 })}
          numColumns={2}
          keyExtractor={(_, i) => `s-${i}`}
          columnWrapperStyle={{ gap: spacing[4], paddingHorizontal: spacing[4] }}
          ItemSeparatorComponent={() => <View style={{ height: spacing[4] }} />}
          renderItem={() => <MediaCardSkeleton width={CARD_WIDTH} />}
        />
      ) : (
        <FlatList
          data={results}
          numColumns={2}
          keyExtractor={(item, i) => `${item.id}-${i}`}
          columnWrapperStyle={{ gap: spacing[4], paddingHorizontal: spacing[4] }}
          ItemSeparatorComponent={() => <View style={{ height: spacing[4] }} />}
          contentContainerStyle={{ paddingBottom: spacing[10] }}
          renderItem={({ item, index }) =>
            item.media_type === "person" ? (
              <PersonCard item={item} index={index} width={CARD_WIDTH} />
            ) : (
              <MediaCard item={item} index={index} width={CARD_WIDTH} />
            )
          }
          ListEmptyComponent={
            q ? (
              <View style={styles.empty}>
                <SearchX size={22} color={colors.mutedForeground} />
                <ThemedText variant="muted" style={{ marginTop: spacing[2] }}>
                  No matches for "{q}".
                </ThemedText>
              </View>
            ) : null
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { padding: spacing[4] },
  title: { fontSize: 30, marginBottom: spacing[3] },
  inputWrap: { position: "relative", justifyContent: "center" },
  inputIcon: { position: "absolute", left: spacing[4], zIndex: 1 },
  input: { paddingLeft: spacing[10] },
  empty: { alignItems: "center", paddingVertical: spacing[16] },
});
