import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { colors } from "@/constants/theme";

export function RatingRing({
  value,
  size = 42,
  style,
}: {
  value?: number | null;
  size?: number;
  style?: object;
}) {
  const pct = Math.max(0, Math.min(100, Math.round((value ?? 0) * 10)));
  const stroke = 3;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const color = pct >= 70 ? colors.chart4 : pct >= 40 ? colors.gold : colors.destructive;

  return (
    <View style={[styles.container, { width: size, height: size }, style]}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colors.muted} strokeWidth={stroke} />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * pct) / 100}
        />
      </Svg>
      <Text style={[styles.label, { fontSize: size * 0.3, color: colors.foreground }]}>
        {pct ? pct : "–"}
        {pct ? <Text style={{ fontSize: size * 0.18 }}>%</Text> : null}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: "rgba(21,25,31,0.85)",
  },
  label: {
    position: "absolute",
    fontFamily: "Roboto_600SemiBold",
  },
});
