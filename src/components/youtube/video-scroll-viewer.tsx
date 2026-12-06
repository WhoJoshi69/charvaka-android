import { useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Linking,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, Play, X } from "lucide-react-native";

import { Button } from "@/components/ui/button";
import { CircleButton } from "@/components/ui/circle-button";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { videoUrl, type YoutubeVideo } from "@/lib/youtube";
import { VideoThumbnail, uploadedAgo } from "./video-card";

const SWIPE_THRESHOLD = 100;

function ViewerPage({
  video,
  height,
  watched,
  busy,
  onMark,
}: {
  video: YoutubeVideo;
  height: number;
  watched: boolean;
  busy: boolean;
  onMark: () => void;
}) {
  const translateX = useRef(new Animated.Value(0)).current;

  // Horizontal swipe right = mark watched. Vertical movement is left to the paging list.
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => !watched && g.dx > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderMove: (_, g) => translateX.setValue(Math.max(0, g.dx)),
        onPanResponderRelease: (_, g) => {
          if (g.dx > SWIPE_THRESHOLD) {
            Animated.timing(translateX, { toValue: 500, duration: 180, useNativeDriver: true }).start(() => {
              translateX.setValue(0);
              onMark();
            });
          } else {
            Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
          }
        },
        onPanResponderTerminate: () => Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start(),
      }),
    [watched, onMark, translateX],
  );

  const swipeHintOpacity = translateX.interpolate({ inputRange: [0, SWIPE_THRESHOLD], outputRange: [0, 1], extrapolate: "clamp" });

  return (
    <View style={[styles.page, { height }]}>
      <Animated.View style={[styles.watchedStamp, { opacity: swipeHintOpacity }]}>
        <Check size={22} color={colors.primaryForeground} strokeWidth={3} />
        <ThemedText style={styles.watchedStampText}>Watched</ThemedText>
      </Animated.View>

      <Animated.View style={{ transform: [{ translateX }] }} {...pan.panHandlers}>
        <Pressable onPress={() => Linking.openURL(videoUrl(video.id))} style={styles.thumb}>
          <VideoThumbnail video={video} />
          <View style={styles.playCircle}>
            <Play size={26} color="#fff" fill="#fff" />
          </View>
          {watched ? (
            <View style={styles.watchedPill}>
              <Check size={13} color={colors.primaryForeground} strokeWidth={3} />
              <ThemedText style={styles.watchedPillText}>Watched</ThemedText>
            </View>
          ) : null}
        </Pressable>

        <View style={styles.info}>
          <ThemedText style={styles.title} numberOfLines={3}>
            {video.title}
          </ThemedText>
          <ThemedText variant="muted" style={{ fontSize: 14, marginTop: spacing[1.5] }}>
            {video.channelTitle} • {uploadedAgo(video.publishedAt)}
          </ThemedText>
          {!watched ? (
            <Button rounded onPress={onMark} disabled={busy} style={{ marginTop: spacing[5], alignSelf: "flex-start" }}>
              {busy ? (
                <ActivityIndicator color={colors.primaryForeground} size="small" />
              ) : (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Check size={18} color={colors.primaryForeground} strokeWidth={2.6} />
                  <ThemedText style={{ color: colors.primaryForeground, fontFamily: fonts.sansBold }}>Mark as watched</ThemedText>
                </View>
              )}
            </Button>
          ) : null}
        </View>
      </Animated.View>
    </View>
  );
}

/**
 * Full-screen, TikTok-style browser over a snapshot of videos:
 * swipe up/down to browse, swipe right (or tap the button) to mark watched and move on.
 */
export function VideoScrollViewer({
  videos,
  open,
  onClose,
  onMark,
}: {
  videos: YoutubeVideo[];
  open: boolean;
  onClose: () => void;
  onMark: (video: YoutubeVideo) => Promise<unknown>;
}) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  // Page height must equal the list's real height, which on Android differs from the window
  // height (status/navigation bars). Using the window height made each page drift a little.
  const [height, setHeight] = useState(windowHeight);
  const listRef = useRef<FlatList<YoutubeVideo>>(null);
  const [index, setIndex] = useState(0);
  const [watched, setWatched] = useState<Set<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);
  // Snapshot so items don't vanish from under the user as they get marked watched.
  const [snapshot, setSnapshot] = useState<YoutubeVideo[]>([]);

  const handleShow = () => {
    setSnapshot(videos);
    setWatched(new Set());
    setIndex(0);
  };

  const mark = async (video: YoutubeVideo, at: number) => {
    setBusyId(video.id);
    try {
      await onMark(video);
      setWatched((prev) => new Set(prev).add(video.id));
      if (at >= snapshot.length - 1) onClose();
      else listRef.current?.scrollToIndex({ index: at + 1, animated: true });
    } catch {
      // the caller shows the error toast
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Modal visible={open} animationType="slide" onShow={handleShow} onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <FlatList
          ref={listRef}
          style={{ flex: 1 }}
          onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
          data={snapshot}
          keyExtractor={(v) => v.id}
          pagingEnabled
          snapToInterval={height}
          snapToAlignment="start"
          decelerationRate="fast"
          disableIntervalMomentum
          showsVerticalScrollIndicator={false}
          getItemLayout={(_, i) => ({ length: height, offset: height * i, index: i })}
          onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.y / height))}
          renderItem={({ item, index: i }) => (
            <ViewerPage
              video={item}
              height={height}
              watched={watched.has(item.id)}
              busy={busyId === item.id}
              onMark={() => mark(item, i)}
            />
          )}
        />

        <View style={[styles.topBar, { paddingTop: insets.top + spacing[2] }]} pointerEvents="box-none">
          <CircleButton tone="glass" onPress={onClose} accessibilityLabel="Close">
            <X size={22} color={colors.foreground} />
          </CircleButton>
          {snapshot.length ? (
            <View style={styles.counter}>
              <ThemedText style={styles.counterText}>
                {Math.min(index + 1, snapshot.length)} / {snapshot.length}
              </ThemedText>
            </View>
          ) : null}
        </View>

        <View style={[styles.hint, { paddingBottom: insets.bottom + spacing[4] }]} pointerEvents="none">
          <ThemedText variant="muted" style={{ fontSize: 13, textAlign: "center" }}>
            Swipe up/down to browse · swipe right to mark watched
          </ThemedText>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  page: { justifyContent: "center", paddingHorizontal: spacing[4] },
  thumb: {
    width: "100%",
    aspectRatio: 16 / 9,
    borderRadius: radius.xl,
    overflow: "hidden",
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  playCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
    paddingLeft: 4,
  },
  watchedPill: {
    position: "absolute",
    top: spacing[3],
    left: spacing[3],
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.primary,
    borderRadius: radius.full,
    paddingHorizontal: spacing[2.5],
    paddingVertical: 4,
  },
  watchedPillText: { color: colors.primaryForeground, fontFamily: fonts.sansBold, fontSize: 13 },
  watchedStamp: {
    position: "absolute",
    top: "28%",
    left: spacing[6],
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: radius.full,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
  },
  watchedStampText: { color: colors.primaryForeground, fontFamily: fonts.sansBold, fontSize: 16 },
  info: { marginTop: spacing[4] },
  title: { fontFamily: fonts.sansBold, fontSize: 20, lineHeight: 26 },
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing[4],
  },
  counter: { backgroundColor: "rgba(21,25,31,0.7)", borderRadius: radius.full, paddingHorizontal: spacing[3], paddingVertical: 6 },
  counterText: { fontFamily: fonts.sansMedium, fontSize: 14 },
  hint: { position: "absolute", bottom: 0, left: 0, right: 0, paddingHorizontal: spacing[6] },
});
