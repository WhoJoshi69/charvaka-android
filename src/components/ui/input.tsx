import { StyleSheet, TextInput, type TextInputProps } from "react-native";

import { colors, radius, spacing } from "@/constants/theme";

export function Input({ style, ...rest }: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={colors.mutedForeground}
      style={[styles.base, style]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    height: 44,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing[4],
    color: colors.foreground,
    fontFamily: "Sora_400Regular",
    fontSize: 14,
  },
});
