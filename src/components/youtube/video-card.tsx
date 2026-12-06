import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { formatDistanceToNowStrict } from "date-fns";
import { Check } from "lucide-react-native";

import { CircleButton } from "@/components/ui/circle-button";
import { PressableScale } from "@/components/ui/pressable-scale";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { videoUrl, type YoutubeVideo } from "@/lib/youtube";

export const uploadedAgo = (iso: string) => `${formatDistanceToNowStrict(new Date(iso))} ago`;

/** maxresdefault isn't generated for every video; fall back to the API thumbnail when it fails. */
export function VideoThumbnail({ video, style }: { video: YoutubeVideo; style?: object }) {
  const [failed, setFailed] = useState(false);
  const uri = failed || !video.thumbnail ? video.fallbackThumbnail : video.thumbnail;
  return (
    <Image
      source={{ uri }}
      style={[StyleSheet.absoluteFill, style]}
      contentFit="cover"
      transition={150}
      onError={() => setFailed(true)}
    />
  );
}

export function VideoCard({
  video,
  showChannel = true,
  selecting,
  selected,
  onToggleSelect,
  onStartSelect,
  onMarkWatched,
}: {
  video: YoutubeVideo;
  showChannel?: boolean;
  selecting: boolean;
  selected: boolean;
  onToggleSelect: () => void;
  onStartSelect: () => void;
  onMarkWatched: () => void;
}) {
  return (
    <PressableScale
      onPress={() => (selecting ? onToggleSelect() : Linking.openURL(videoUrl(video.id)))}
      onLongPress={onStartSelect}
      delayLongPress={350}
      scaleTo={0.98}
      style={styles.card}
    >
      <View style={[styles.thumb, selected && styles.thumbSelected]}>
        <VideoThumbnail video={video} />
        {selecting ? (
          <View style={[styles.checkbox, selected && styles.checkboxOn]}>
            {selected ? <Check size={16} color={colors.primaryForeground} strokeWidth={3} /> : null}
          </View>
        ) : null}
      </View>
      <View style={styles.metaRow}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <ThemedText numberOfLines={2} style={styles.title}>
            {video.title}
          </ThemedText>
          <ThemedText variant="muted" numberOfLines={1} style={styles.sub}>
            {showChannel ? `${video.channelTitle} • ` : ""}
            {uploadedAgo(video.publishedAt)}
          </ThemedText>
        </View>
        {!selecting ? (
          <CircleButton size={44} onPress={onMarkWatched} accessibilityLabel="Mark as watched">
            <Check size={20} color={colors.foreground} strokeWidth={2.6} />
          </CircleButton>
        ) : null}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: spacing[4] },
  thumb: {
    width: "100%",
    aspectRatio: 16 / 9,
    borderRadius: radius.xl,
    overflow: "hidden",
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: "transparent",
  },
  thumbSelected: { borderColor: colors.primary },
  checkbox: {
    position: "absolute",
    top: spacing[2.5],
    left: spacing[2.5],
    width: 28,
    height: 28,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: "#fff",
    backgroundColor: "rgba(21,25,31,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  metaRow: { flexDirection: "row", alignItems: "center", gap: spacing[3], marginTop: spacing[2.5] },
  title: { fontFamily: fonts.sansMedium, fontSize: 16, lineHeight: 21 },
  sub: { fontSize: 13, marginTop: 3 },
});
