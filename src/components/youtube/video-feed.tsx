import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CheckCheck, GalleryVerticalEnd, ListChecks, X } from "lucide-react-native";

import { Shimmer } from "@/components/shimmer";
import { Button } from "@/components/ui/button";
import { ThemedText } from "@/components/ui/themed-text";
import { useGrid } from "@/hooks/use-layout";
import { colors, fonts, radius, spacing, TAB_BAR_CLEARANCE } from "@/constants/theme";
import { haptics } from "@/lib/haptics";
import { toast } from "@/lib/toast";
import { useMarkVideosWatched, type YoutubeVideo } from "@/lib/youtube";
import { VideoCard } from "./video-card";
import { VideoScrollViewer } from "./video-scroll-viewer";

function ToolbarChip({ icon, label, onPress, active }: { icon: React.ReactNode; label: string; onPress: () => void; active?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && { opacity: 0.75 }]}>
      {icon}
      <ThemedText style={[styles.chipText, active && { color: colors.primaryMutedForeground }]}>{label}</ThemedText>
    </Pressable>
  );
}

/**
 * Unwatched-video list shared by the subscriptions feed and the channel page:
 * per-video mark watched, long-press / "Select" for bulk marking, and the full-screen swipe viewer.
 */
export function VideoFeed({
  videos,
  isLoading,
  header,
  countLabel,
  emptyText,
  showChannel = true,
  onEndReached,
  loadingMore,
  onRefresh,
  refreshing = false,
  bottomInset = TAB_BAR_CLEARANCE,
}: {
  videos: YoutubeVideo[];
  isLoading: boolean;
  header?: React.ReactElement;
  countLabel: string;
  emptyText: string;
  showChannel?: boolean;
  onEndReached?: () => void;
  loadingMore?: boolean;
  onRefresh?: () => void;
  refreshing?: boolean;
  bottomInset?: number;
}) {
  const insets = useSafeAreaInsets();
  const markWatched = useMarkVideosWatched();
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [viewerOpen, setViewerOpen] = useState(false);

  const selectedVideos = useMemo(() => videos.filter((v) => selected.has(v.id)), [videos, selected]);
  const allSelected = videos.length > 0 && selectedVideos.length === videos.length;

  const exitSelect = () => {
    setSelecting(false);
    setSelected(new Set());
  };
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // Optimistic: videos leave the feed at once; the save runs in the background and they come back
  // with an error toast if it fails.
  const mark = (list: YoutubeVideo[]) => {
    markWatched.mutate(list, {
      onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't mark as watched"),
    });
    haptics.success();
    toast.success(list.length === 1 ? "Marked as watched" : `Marked ${list.length} videos as watched`);
  };

  const toolbar = (
    <View style={styles.toolbar}>
      <ThemedText variant="muted" style={{ fontSize: 15, flex: 1 }}>
        {countLabel}
      </ThemedText>
      {videos.length ? (
        <>
          <ToolbarChip
            icon={<GalleryVerticalEnd size={16} color={colors.foreground} />}
            label="Scroll"
            onPress={() => setViewerOpen(true)}
          />
          <ToolbarChip
            icon={
              selecting ? (
                <X size={16} color={colors.primaryMutedForeground} />
              ) : (
                <ListChecks size={16} color={colors.foreground} />
              )
            }
            label={selecting ? "Cancel" : "Select"}
            active={selecting}
            onPress={() => (selecting ? exitSelect() : setSelecting(true))}
          />
        </>
      ) : null}
    </View>
  );

  // One video per row on phones; two or three side by side on tablets and in landscape.
  const { columns } = useGrid({ minItemWidth: 340, gap: 0, padding: 0 });

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={isLoading ? [] : videos}
        key={columns}
        numColumns={columns}
        keyExtractor={(v) => v.id}
        ListHeaderComponent={
          <>
            {header}
            {toolbar}
          </>
        }
        ItemSeparatorComponent={() => <View style={{ height: spacing[5] }} />}
        contentContainerStyle={{ paddingBottom: bottomInset + (selecting ? 80 : 0) }}
        onEndReachedThreshold={2}
        onEndReached={onEndReached}
        refreshControl={
          onRefresh ? (
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />
          ) : undefined
        }
        renderItem={({ item }) => (
          <View style={{ width: `${100 / columns}%` }}>
          <VideoCard
            video={item}
            showChannel={showChannel}
            selecting={selecting}
            selected={selected.has(item.id)}
            onToggleSelect={() => toggle(item.id)}
            onStartSelect={() => {
              setSelecting(true);
              toggle(item.id);
            }}
            onMarkWatched={() => mark([item])}
          />
          </View>
        )}
        ListEmptyComponent={
          isLoading ? (
            <View style={{ paddingHorizontal: spacing[4], gap: spacing[5] }}>
              {[0, 1, 2].map((i) => (
                <Shimmer key={i} style={{ width: "100%", aspectRatio: 16 / 9, borderRadius: radius.xl }} />
              ))}
            </View>
          ) : (
            <View style={styles.empty}>
              <CheckCheck size={26} color={colors.mutedForeground} />
              <ThemedText variant="muted" style={{ marginTop: spacing[2], textAlign: "center" }}>
                {emptyText}
              </ThemedText>
            </View>
          )
        }
        ListFooterComponent={
          loadingMore ? <ActivityIndicator color={colors.primary} style={{ marginVertical: spacing[5] }} /> : undefined
        }
      />

      {selecting ? (
        <View style={[styles.selectionBar, { bottom: bottomInset === TAB_BAR_CLEARANCE ? Math.max(insets.bottom, 12) + 64 + 12 : insets.bottom + spacing[3] }]}>
          <Pressable
            onPress={() => setSelected(allSelected ? new Set() : new Set(videos.map((v) => v.id)))}
            hitSlop={8}
            style={{ paddingHorizontal: spacing[2] }}
          >
            <ThemedText style={{ fontFamily: fonts.sansMedium }}>{allSelected ? "Clear" : "Select all"}</ThemedText>
          </Pressable>
          <Button
            rounded
            disabled={!selectedVideos.length}
            onPress={() => {
              mark(selectedVideos);
              exitSelect();
            }}
          >
            {selectedVideos.length ? `Mark ${selectedVideos.length} as watched` : "Mark as watched"}
          </Button>
        </View>
      ) : null}

      <VideoScrollViewer videos={videos} open={viewerOpen} onClose={() => setViewerOpen(false)} onMark={(v) => mark([v])} />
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
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.card,
    borderRadius: radius.full,
    paddingHorizontal: 14,
    paddingVertical: spacing[2],
  },
  chipActive: { backgroundColor: colors.primaryMuted },
  chipText: { fontFamily: fonts.sansMedium, fontSize: 14 },
  empty: {
    alignItems: "center",
    paddingVertical: spacing[16],
    paddingHorizontal: spacing[6],
    marginHorizontal: spacing[4],
    borderRadius: radius["2xl"],
    backgroundColor: colors.surface,
  },
  selectionBar: {
    position: "absolute",
    left: spacing[4],
    right: spacing[4],
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.tabActive,
    borderRadius: radius.full,
    padding: 6,
    paddingLeft: spacing[3],
    elevation: 14,
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
});
