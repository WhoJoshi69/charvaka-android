// Single fixed dark theme, ported from cine-chaser-82's src/styles.css OKLCH tokens
// converted to sRGB hex/rgba so React Native StyleSheet can consume them directly.

export const colors = {
  background: "#040405",
  foreground: "#f5f5f6",
  surface: "#0c0c0e",
  surface2: "#161619",
  card: "#0c0c0e",
  cardForeground: "#f5f5f6",
  popover: "#0f0f12",
  popoverForeground: "#f5f5f6",
  primary: "#84d2ff",
  primaryForeground: "#050f15",
  secondary: "#1f1f22",
  secondaryForeground: "#f5f5f6",
  muted: "#1a1a1d",
  mutedForeground: "#97989d",
  accent: "#232428",
  accentForeground: "#f8f8fa",
  destructive: "#ee343b",
  destructiveForeground: "#f8f8fa",
  border: "rgba(255,255,255,0.09)",
  input: "rgba(255,255,255,0.12)",
  ring: "rgba(132,210,255,0.6)",
  gold: "#f8bd2c",
  teal: "#2bd2c2",
  chart1: "#f8bd2c",
  chart2: "#2bd2c2",
  chart3: "#f66c6d",
  chart4: "#6bc670",
  chart5: "#aa8dde",
  sidebar: "#09090b",
  shadowGlow: "rgba(132,210,255,0.45)",
  shimmerHighlight: "rgba(255,255,255,0.07)",
} as const;

export const gradients = {
  gold: ["#f9d460", "#f89700"] as const,
  // fade under hero backdrops: solid background fading to transparent
  fade: ["transparent", colors.background] as const,
  // darkens the bottom of poster cards
  card: ["transparent", "rgba(2,2,2,0.95)"] as const,
};

export const radius = {
  sm: 8,
  md: 10,
  lg: 12,
  xl: 16,
  "2xl": 20,
  "3xl": 24,
  full: 999,
};

export const spacing = {
  0.5: 2,
  1: 4,
  1.5: 6,
  2: 8,
  2.5: 10,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  7: 28,
  8: 32,
  10: 40,
  12: 48,
  14: 56,
  16: 64,
} as const;

export const fonts = {
  sans: "Sora_400Regular",
  sansMedium: "Sora_500Medium",
  sansSemibold: "Sora_600SemiBold",
  sansBold: "Sora_700Bold",
  display: "BebasNeue_400Regular",
};

// approximates cubic-bezier(0.22, 1, 0.36, 1) — a fast-out, gentle-settle ease
export const easeRise = [0.22, 1, 0.36, 1] as const;
export const RISE_DURATION_MS = 500;
export const riseDelay = (index: number) => Math.min(index, 12) * 45;

export const shadowGlow = {
  shadowColor: colors.primary,
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.45,
  shadowRadius: 20,
  elevation: 10,
};

export const shadowElevated = {
  shadowColor: "#000000",
  shadowOffset: { width: 0, height: 14 },
  shadowOpacity: 0.9,
  shadowRadius: 28,
  elevation: 16,
};
