import * as WebBrowser from "expo-web-browser";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { Play, Trash2 } from "lucide-react-native";

import { Shimmer } from "@/components/shimmer";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, radius, spacing } from "@/constants/theme";
import { useTrailerActions, useTrailerRows, type TrailerRow } from "@/lib/trailers";

function youtubeVideoId(url: string) {
  const match = url.match(/(?:v=|\/embed\/|\/shorts\/|youtu\.be\/)([\w-]{11})/);
  return match?.[1] ?? null;
}

function youtubeThumbnail(url: string) {
  const id = youtubeVideoId(url);
  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
}

function TrailerCard({ trailer }: { trailer: TrailerRow }) {
  const { remove } = useTrailerActions();
  const thumbnail = youtubeThumbnail(trailer.youtube_link) ?? trailer.poster_url;

  return (
    <View style={styles.card}>
      <Pressable onPress={() => WebBrowser.openBrowserAsync(trailer.youtube_link)}>
        <View style={styles.thumbWrap}>
          {thumbnail ? (
            <Image source={{ uri: thumbnail }} style={StyleSheet.absoluteFill} contentFit="cover" />
          ) : (
            <View style={[StyleSheet.absoluteFill, styles.noThumb]}>
              <ThemedText variant="muted">No thumbnail</ThemedText>
            </View>
          )}
          <View style={styles.playOverlay}>
            <Play size={20} color={colors.primary} fill={colors.primary} />
          </View>
        </View>
      </Pressable>

      <Pressable style={styles.removeButton} onPress={() => remove.mutate(trailer.id)}>
        <Trash2 size={14} color={colors.foreground} />
      </Pressable>

      <ThemedText numberOfLines={1} style={{ marginTop: spacing[2], fontSize: 13, fontFamily: "Sora_500Medium" }}>
        {trailer.name}
      </ThemedText>
    </View>
  );
}

export default function TrailersScreen() {
  const { data, isLoading } = useTrailerRows();
  const rows = data ?? [];

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={styles.header}>
        <ThemedText variant="eyebrow">Saved</ThemedText>
        <ThemedText variant="display" style={styles.title}>
          Trailers
        </ThemedText>
        <ThemedText variant="muted">{rows.length} trailers saved</ThemedText>
      </View>

      {isLoading ? (
        <View style={{ paddingHorizontal: spacing[4], flexDirection: "row", flexWrap: "wrap", gap: spacing[4] }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <Shimmer key={i} style={{ width: "46%", aspectRatio: 16 / 9, borderRadius: radius.lg }} />
          ))}
        </View>
      ) : (
        <FlatList
          data={rows}
          numColumns={2}
          keyExtractor={(t) => t.id}
          columnWrapperStyle={{ gap: spacing[4], paddingHorizontal: spacing[4] }}
          ItemSeparatorComponent={() => <View style={{ height: spacing[4] }} />}
          contentContainerStyle={{ paddingBottom: spacing[10] }}
          ListEmptyComponent={
            <View style={styles.emptyPanel}>
              <ThemedText variant="muted">No trailers saved yet.</ThemedText>
            </View>
          }
          renderItem={({ item }) => <TrailerCard trailer={item} />}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { padding: spacing[4] },
  title: { fontSize: 30 },
  card: { flex: 1 },
  thumbWrap: {
    aspectRatio: 16 / 9,
    borderRadius: radius.lg,
    overflow: "hidden",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  noThumb: { alignItems: "center", justifyContent: "center" },
  playOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  removeButton: {
    position: "absolute",
    right: spacing[2],
    top: spacing[2],
    width: 28,
    height: 28,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(4,4,5,0.85)",
  },
  emptyPanel: {
    alignItems: "center",
    paddingVertical: spacing[16],
    marginHorizontal: spacing[4],
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
