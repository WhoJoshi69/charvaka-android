import { Pressable, StyleSheet, View } from "react-native";

import { colors, radius, spacing } from "@/constants/theme";
import { haptics } from "@/lib/haptics";
import { ThemedText } from "./themed-text";

export function SegmentedTabs<T extends string>({
  value,
  onChange,
  options,
  stretch = false,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  /** Fill the full width with equal-width segments instead of hugging the labels. */
  stretch?: boolean;
}) {
  return (
    <View style={[styles.container, stretch && styles.containerStretch]}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => {
              if (opt.value !== value) haptics.select();
              onChange(opt.value);
            }}
            style={[styles.tab, stretch && styles.tabStretch, active && styles.tabActive]}
          >
            <ThemedText numberOfLines={1} style={[styles.label, stretch && styles.labelStretch, active && styles.labelActive]}>{opt.label}</ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignSelf: "flex-start",
    backgroundColor: colors.surface2,
    borderRadius: radius.full,
    padding: 5,
    gap: 2,
  },
  tab: {
    // In a tight space, truncate labels rather than overflow.
    flexShrink: 1,
    paddingVertical: spacing[2.5],
    paddingHorizontal: spacing[5],
    borderRadius: radius.full,
    alignItems: "center",
  },
  containerStretch: { alignSelf: "stretch" },
  tabStretch: { flex: 1, paddingHorizontal: spacing[1] },
  labelStretch: { fontSize: 14 },
  tabActive: { backgroundColor: colors.primaryMuted },
  label: { fontSize: 15, fontFamily: "Roboto_500Medium", color: colors.foreground },
  labelActive: { color: colors.primaryMutedForeground },
});
