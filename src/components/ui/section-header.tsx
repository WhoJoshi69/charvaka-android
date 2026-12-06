import { Pressable, StyleSheet, View } from "react-native";
import { ChevronRight } from "lucide-react-native";

import { colors, fonts, spacing } from "@/constants/theme";
import { ThemedText } from "./themed-text";

/** Moviebase-style section title: bold heading, optional chevron when it links somewhere, optional right slot. */
export function SectionHeader({
  title,
  subtitle,
  onPress,
  right,
  size = "lg",
}: {
  title: string;
  subtitle?: string;
  onPress?: () => void;
  right?: React.ReactNode;
  size?: "lg" | "md";
}) {
  const titleNode = (
    <View style={styles.titleRow}>
      <ThemedText style={[styles.title, size === "md" && styles.titleMd]} numberOfLines={1}>
        {title}
      </ThemedText>
      {onPress ? <ChevronRight size={size === "md" ? 20 : 24} color={colors.mutedForeground} strokeWidth={2.4} /> : null}
      {subtitle ? <ThemedText variant="muted" style={styles.subtitle}>{subtitle}</ThemedText> : null}
    </View>
  );

  return (
    <View style={styles.row}>
      {onPress ? (
        <Pressable onPress={onPress} hitSlop={8} style={{ flexShrink: 1 }}>
          {titleNode}
        </Pressable>
      ) : (
        <View style={{ flexShrink: 1 }}>{titleNode}</View>
      )}
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing[4],
    marginBottom: spacing[3],
    gap: spacing[3],
  },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing[1.5] },
  title: { fontFamily: fonts.sansBold, fontSize: 24, color: colors.foreground, letterSpacing: -0.3 },
  titleMd: { fontSize: 19 },
  subtitle: { marginLeft: spacing[1], fontSize: 15, marginTop: 3 },
});
