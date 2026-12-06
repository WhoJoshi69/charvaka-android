// Single fixed dark theme modelled on the Moviebase app: slate-navy surfaces,
// a warm orange accent, Roboto typography and soft rounded shapes.

export const colors = {
  background: "#15191f",
  foreground: "#ffffff",
  surface: "#1e2329",
  surface2: "#2c3239",
  card: "#242a31",
  cardForeground: "#ffffff",
  popover: "#1e2329",
  popoverForeground: "#ffffff",
  primary: "#fb8a2c",
  primaryForeground: "#15191f",
  // tinted orange used for selected pills (segmented control, active toggles)
  primaryMuted: "#7b3801",
  primaryMutedForeground: "#ffd0ac",
  // subtle orange wash behind an active circular action button
  primarySoft: "#48382d",
  secondary: "#242a31",
  secondaryForeground: "#ffffff",
  muted: "#2c3239",
  mutedForeground: "#9aa1aa",
  accent: "#2c3239",
  accentForeground: "#ffffff",
  destructive: "#ef4b4b",
  destructiveForeground: "#ffffff",
  border: "rgba(255,255,255,0.08)",
  input: "rgba(255,255,255,0.10)",
  ring: "rgba(251,138,44,0.6)",
  gold: "#f5c518",
  teal: "#2bd2c2",
  chart1: "#f5c518",
  chart2: "#2bd2c2",
  chart3: "#f66c6d",
  chart4: "#4cc76a",
  chart5: "#aa8dde",
  tabBar: "#272b2e",
  tabActive: "#353c47",
  overlay: "rgba(21,25,31,0.78)",
  shadowGlow: "rgba(251,138,44,0.35)",
  shimmerHighlight: "rgba(255,255,255,0.06)",
} as const;

export const gradients = {
  gold: ["#ffb066", "#fb8a2c"] as const,
  fade: ["transparent", colors.background] as const,
  card: ["transparent", "rgba(21,25,31,0.95)"] as const,
};

export const radius = {
  sm: 6,
  md: 8,
  lg: 10,
  xl: 14,
  "2xl": 20,
  "3xl": 28,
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
  24: 96,
} as const;

export const fonts = {
  sans: "Roboto_400Regular",
  sansMedium: "Roboto_500Medium",
  sansSemibold: "Roboto_600SemiBold",
  sansBold: "Roboto_700Bold",
  display: "Roboto_700Bold",
};

// Height reserved at the bottom of scrollable screens so content clears the floating tab bar.
export const TAB_BAR_CLEARANCE = 110;

export const easeRise = [0.22, 1, 0.36, 1] as const;
export const RISE_DURATION_MS = 400;
export const riseDelay = (index: number) => Math.min(index, 12) * 35;

export const shadowGlow = {
  shadowColor: colors.primary,
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.35,
  shadowRadius: 16,
  elevation: 8,
};

export const shadowElevated = {
  shadowColor: "#000000",
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.5,
  shadowRadius: 20,
  elevation: 14,
};
