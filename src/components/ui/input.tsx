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
    height: 48,
    borderRadius: radius.full,
    borderWidth: 0,
    backgroundColor: colors.surface2,
    paddingHorizontal: spacing[4],
    color: colors.foreground,
    fontFamily: "Roboto_400Regular",
    fontSize: 15,
  },
});
