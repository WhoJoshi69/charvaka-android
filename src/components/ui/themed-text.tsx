import { Text, type TextProps } from "react-native";

import { colors, fonts } from "@/constants/theme";

type Variant = "body" | "muted" | "display" | "eyebrow" | "label";

export function ThemedText({ variant = "body", style, ...rest }: TextProps & { variant?: Variant }) {
  return <Text style={[variantStyles[variant], style]} {...rest} />;
}

const variantStyles = {
  body: { fontFamily: fonts.sans, color: colors.foreground, fontSize: 14 },
  muted: { fontFamily: fonts.sans, color: colors.mutedForeground, fontSize: 13 },
  display: {
    fontFamily: fonts.display,
    color: colors.foreground,
    textTransform: "uppercase" as const,
    letterSpacing: 0.5,
  },
  eyebrow: {
    fontFamily: "Sora_600SemiBold",
    color: colors.primary,
    fontSize: 11,
    letterSpacing: 2.5,
    textTransform: "uppercase" as const,
  },
  label: {
    fontFamily: "Sora_600SemiBold",
    color: colors.mutedForeground,
    fontSize: 10,
    letterSpacing: 1.5,
    textTransform: "uppercase" as const,
  },
};
