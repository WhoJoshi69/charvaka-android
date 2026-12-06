import { Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from "react-native";

import { colors, radius } from "@/constants/theme";

/**
 * Round icon button used across the Moviebase-style UI: header actions,
 * "+" quick-add on posters, check/track toggles on list rows.
 */
export function CircleButton({
  size = 44,
  tone = "default",
  style,
  children,
  ...rest
}: PressableProps & {
  size?: number;
  /** default: slate surface; active: solid orange; soft: orange-tinted; glass: translucent over imagery */
  tone?: "default" | "active" | "soft" | "glass";
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      hitSlop={6}
      style={({ pressed }) => [
        styles.base,
        { width: size, height: size },
        toneStyles[tone],
        pressed && { opacity: 0.75 },
        style,
      ]}
      {...rest}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.full, alignItems: "center", justifyContent: "center" },
});

const toneStyles = StyleSheet.create({
  default: { backgroundColor: colors.card },
  active: { backgroundColor: colors.primary },
  soft: { backgroundColor: colors.primarySoft },
  glass: { backgroundColor: "rgba(21,25,31,0.62)", borderWidth: 1, borderColor: "rgba(255,255,255,0.10)" },
});
