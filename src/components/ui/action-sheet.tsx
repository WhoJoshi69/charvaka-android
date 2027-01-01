import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Modal, PanResponder, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";

import { colors, radius, spacing } from "@/constants/theme";

const DISMISS_DISTANCE = 90;

/**
 * Bottom sheet: the backdrop fades while the sheet springs up, and it can be dragged down by its
 * handle to dismiss. Closing animates out before the modal unmounts.
 */
export function ActionSheet({
  open,
  onOpenChange,
  onClosed,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Runs once the close animation has finished: put heavy work here so it can't stall the slide-out. */
  onClosed?: () => void;
  children: React.ReactNode;
}) {
  const { height } = useWindowDimensions();
  const [mounted, setMounted] = useState(open);
  const progress = useRef(new Animated.Value(0)).current; // 0 hidden → 1 shown
  const drag = useRef(new Animated.Value(0)).current; // extra downward drag while swiping

  useEffect(() => {
    if (open) {
      setMounted(true);
      drag.setValue(0);
      Animated.spring(progress, { toValue: 1, damping: 22, stiffness: 240, mass: 0.9, useNativeDriver: true }).start();
    } else if (mounted) {
      Animated.timing(progress, { toValue: 0, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(
        ({ finished }) => {
          if (finished) setMounted(false);
          // The modal covers the whole screen and swallows touches until it's really gone, so let it
          // unmount before any heavy work starts; otherwise the page behind can't be scrolled.
          setTimeout(() => onClosed?.(), 60);
        },
      );
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => g.dy > 4,
        onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > DISMISS_DISTANCE || g.vy > 1.2) onOpenChange(false);
          else Animated.spring(drag, { toValue: 0, damping: 20, stiffness: 300, useNativeDriver: true }).start();
        },
      }),
    [drag, onOpenChange],
  );

  const translateY = Animated.add(
    progress.interpolate({ inputRange: [0, 1], outputRange: [height * 0.6, 0] }),
    drag,
  );

  return (
    <Modal visible={mounted} transparent animationType="none" statusBarTranslucent onRequestClose={() => onOpenChange(false)}>
      <View style={styles.root}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => onOpenChange(false)} />
        </Animated.View>
        <Animated.View style={[styles.sheet, { transform: [{ translateY }] }]}>
          <View {...pan.panHandlers} style={styles.handleZone}>
            <View style={styles.grabber} />
          </View>
          <ScrollView bounces={false}>{children}</ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

export function ActionSheetItem({
  children,
  onPress,
}: {
  children: React.ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.accent }]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // On tablets and in landscape the sheet stays a centred, phone-width panel instead of spanning the screen.
  root: { flex: 1, justifyContent: "flex-end", alignItems: "center" },
  backdrop: { backgroundColor: "rgba(0,0,0,0.6)" },
  handleZone: { paddingTop: spacing[1], paddingBottom: spacing[2] },
  sheet: {
    backgroundColor: colors.popover,
    borderTopLeftRadius: radius["3xl"],
    borderTopRightRadius: radius["3xl"],
    paddingBottom: spacing[8],
    maxHeight: "85%",
    width: "100%",
    maxWidth: 560,
  },
  grabber: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.surface2,
    marginVertical: spacing[2],
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    paddingHorizontal: spacing[5],
    paddingVertical: 14,
  },
});
