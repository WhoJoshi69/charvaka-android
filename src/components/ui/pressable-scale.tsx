import { Pressable, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { haptics } from "@/lib/haptics";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const PRESS_IN = { damping: 18, stiffness: 420, mass: 0.6 };
const PRESS_OUT = { damping: 14, stiffness: 260, mass: 0.6 };

/**
 * Pressable that springs down slightly while held and bounces back on release (runs on the UI
 * thread via Reanimated). Long-presses get a medium haptic tick automatically.
 */
export function PressableScale({
  scaleTo = 0.96,
  style,
  onPressIn,
  onPressOut,
  onLongPress,
  ...rest
}: Omit<PressableProps, "style"> & { scaleTo?: number; style?: StyleProp<ViewStyle> }) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e: GestureResponderEvent) => {
        scale.value = withSpring(scaleTo, PRESS_IN);
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        scale.value = withSpring(1, PRESS_OUT);
        onPressOut?.(e);
      }}
      onLongPress={
        onLongPress
          ? (e: GestureResponderEvent) => {
              haptics.press();
              onLongPress(e);
            }
          : undefined
      }
      style={[style, animatedStyle]}
    />
  );
}
