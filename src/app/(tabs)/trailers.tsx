import { useState } from "react";
import * as WebBrowser from "expo-web-browser";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { Play, Trash2 } from "lucide-react-native";

import { Shimmer } from "@/components/shimmer";
import { TrailerFeedList } from "@/components/trailer-feed";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ThemedText } from "@/components/ui/themed-text";
import { useGrid } from "@/hooks/use-layout";
import { colors, fonts, radius, spacing, TAB_BAR_CLEARANCE } from "@/constants/theme";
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
            <View style={styles.playCircle}>
              <Play size={18} color={colors.primaryForeground} fill={colors.primaryForeground} />
            </View>
          </View>
        </View>
      </Pressable>

      <Pressable style={styles.removeButton} onPress={() => remove.mutate(trailer.id)}>
        <Trash2 size={14} color={colors.foreground} />
      </Pressable>

      <ThemedText numberOfLines={2} style={{ marginTop: spacing[2], fontSize: 15 }}>
        {trailer.name}
      </ThemedText>
    </View>
  );
}

export default function TrailersScreen() {
  const { data, isLoading } = useTrailerRows();
  const rows = data ?? [];
  const [tab, setTab] = useState<"latest" | "saved">("latest");
  const { columns, itemWidth } = useGrid({ minItemWidth: 220, gap: spacing[4], minColumns: 2 });

  const header = (
    <View style={styles.header}>
      <ThemedText style={styles.title}>Trailers</ThemedText>
      <View style={{ marginTop: spacing[3] }}>
        <SegmentedTabs
          stretch
          value={tab}
          onChange={setTab}
          options={[
            { value: "latest", label: "Latest" },
            { value: "saved", label: `Saved (${rows.length})` },
          ]}
        />
      </View>
      {tab === "latest" ? (
        <ThemedText variant="muted" style={{ fontSize: 13, marginTop: spacing[3] }}>
          From FirstShowing.net. Titles you add to a list leave the feed.
        </ThemedText>
      ) : null}
    </View>
  );

  if (tab === "latest") {
    return (
      <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.background }}>
        <TrailerFeedList header={header} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.background }}>
      {header}

      {isLoading ? (
        <View style={{ paddingHorizontal: spacing[4], flexDirection: "row", flexWrap: "wrap", gap: spacing[4] }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <Shimmer key={i} style={{ width: "46%", aspectRatio: 16 / 9, borderRadius: radius.lg }} />
          ))}
        </View>
      ) : (
        <FlatList
          data={rows}
          key={columns}
          numColumns={columns}
          keyExtractor={(t) => t.id}
          columnWrapperStyle={{ gap: spacing[4], paddingHorizontal: spacing[4] }}
          ItemSeparatorComponent={() => <View style={{ height: spacing[4] }} />}
          contentContainerStyle={{ paddingBottom: TAB_BAR_CLEARANCE }}
          ListEmptyComponent={
            <View style={styles.emptyPanel}>
              <ThemedText variant="muted">No trailers saved yet.</ThemedText>
            </View>
          }
          renderItem={({ item }) => (
            <View style={{ width: itemWidth }}>
              <TrailerCard trailer={item} />
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing[4], paddingTop: spacing[3], paddingBottom: spacing[4] },
  title: { fontFamily: fonts.sansBold, fontSize: 30 },
  card: { width: "100%" },
  thumbWrap: {
    aspectRatio: 16 / 9,
    borderRadius: radius.xl,
    overflow: "hidden",
    backgroundColor: colors.card,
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
  playCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingLeft: 3,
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
    backgroundColor: "rgba(21,25,31,0.7)",
  },
  emptyPanel: {
    alignItems: "center",
    paddingVertical: spacing[16],
    marginHorizontal: spacing[4],
    borderRadius: radius["2xl"],
    backgroundColor: colors.surface,
  },
});
