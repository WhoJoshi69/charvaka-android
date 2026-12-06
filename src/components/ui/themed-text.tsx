import { Text, type TextProps } from "react-native";

import { colors, fonts } from "@/constants/theme";

type Variant = "body" | "muted" | "display" | "eyebrow" | "label";

export function ThemedText({ variant = "body", style, ...rest }: TextProps & { variant?: Variant }) {
  return <Text style={[variantStyles[variant], style]} {...rest} />;
}

const variantStyles = {
  body: { fontFamily: fonts.sans, color: colors.foreground, fontSize: 15 },
  muted: { fontFamily: fonts.sans, color: colors.mutedForeground, fontSize: 14 },
  display: {
    fontFamily: fonts.display,
    color: colors.foreground,
    letterSpacing: -0.2,
  },
  eyebrow: {
    fontFamily: fonts.sansBold,
    color: colors.primary,
    fontSize: 12,
  },
  label: {
    fontFamily: fonts.sansMedium,
    color: colors.mutedForeground,
    fontSize: 12,
  },
};
