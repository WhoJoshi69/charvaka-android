import { useEffect } from "react";
import { Easing, useSharedValue, withDelay, withTiming, useAnimatedStyle } from "react-native-reanimated";

import { RISE_DURATION_MS, riseDelay } from "@/constants/theme";

// Mirrors the web's `animate-rise` utility: fade + translateY(18 -> 0) on mount,
// staggered by index (min(index,12) * 45ms), eased like cubic-bezier(0.22,1,0.36,1).
export function useRiseIn(index = 0) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(18);

  useEffect(() => {
    const delay = riseDelay(index);
    const easing = Easing.bezier(0.22, 1, 0.36, 1);
    opacity.value = withDelay(delay, withTiming(1, { duration: RISE_DURATION_MS, easing }));
    translateY.value = withDelay(delay, withTiming(0, { duration: RISE_DURATION_MS, easing }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  return useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));
}
