import { Pressable, StyleSheet, View } from "react-native";

import { colors, radius, spacing } from "@/constants/theme";
import { ThemedText } from "./themed-text";

export function SegmentedTabs<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <View style={styles.container}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={[styles.tab, active && styles.tabActive]}
          >
            <ThemedText style={[styles.label, active && styles.labelActive]}>{opt.label}</ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderRadius: radius.full,
    padding: spacing[1],
    gap: spacing[1],
  },
  tab: {
    flex: 1,
    paddingVertical: spacing[2],
    borderRadius: radius.full,
    alignItems: "center",
  },
  tabActive: { backgroundColor: colors.primary },
  label: { fontSize: 13, fontFamily: "Sora_500Medium", color: colors.mutedForeground },
  labelActive: { color: colors.primaryForeground },
});
