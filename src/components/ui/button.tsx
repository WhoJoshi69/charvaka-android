import { ActivityIndicator, StyleSheet, Text, type PressableProps, type ViewStyle } from "react-native";

import { colors, radius, spacing } from "@/constants/theme";
import { PressableScale } from "./pressable-scale";

export type ButtonVariant = "default" | "secondary" | "ghost" | "destructive";
export type ButtonSize = "default" | "sm" | "lg" | "icon";

type Props = Omit<PressableProps, "style"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  rounded?: boolean;
  loading?: boolean;
  style?: ViewStyle | ViewStyle[];
  textStyle?: object;
  children?: React.ReactNode;
};

export function Button({
  variant = "default",
  size = "default",
  rounded = false,
  loading = false,
  style,
  textStyle,
  children,
  disabled,
  ...rest
}: Props) {
  const isTextChild = typeof children === "string";

  return (
    <PressableScale
      disabled={disabled || loading}
      scaleTo={0.96}
      style={[
        styles.base,
        variantStyles[variant],
        sizeStyles[size],
        rounded && { borderRadius: radius.full },
        (disabled || loading) && styles.disabled,
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator size="small" color={variant === "default" ? colors.primaryForeground : colors.foreground} />
      ) : isTextChild ? (
        <Text style={[styles.text, variantTextStyles[variant], textStyle]}>{children}</Text>
      ) : (
        children
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[2],
    borderRadius: radius.lg,
  },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.4 },
  text: {
    fontFamily: "Roboto_500Medium",
    fontSize: 15,
  },
});

const variantStyles = StyleSheet.create({
  default: { backgroundColor: colors.primary },
  secondary: { backgroundColor: colors.secondary },
  ghost: { backgroundColor: "transparent" },
  destructive: { backgroundColor: colors.destructive },
});

const variantTextStyles = StyleSheet.create({
  default: { color: colors.primaryForeground },
  secondary: { color: colors.secondaryForeground },
  ghost: { color: colors.foreground },
  destructive: { color: colors.destructiveForeground },
});

const sizeStyles = StyleSheet.create({
  default: { paddingHorizontal: spacing[5], paddingVertical: spacing[3] },
  sm: { paddingHorizontal: spacing[3], paddingVertical: spacing[1.5] },
  lg: { paddingHorizontal: spacing[6], paddingVertical: spacing[3] },
  icon: { width: 44, height: 44, paddingHorizontal: 0, paddingVertical: 0, borderRadius: radius.full },
});
