import { StyleSheet, TextInput, type TextInputProps } from "react-native";

import { colors, radius, spacing } from "@/constants/theme";

export function Input({ style, ref, ...rest }: TextInputProps & { ref?: React.Ref<React.ComponentRef<typeof TextInput>> }) {
  return (
    <TextInput
      ref={ref}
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
