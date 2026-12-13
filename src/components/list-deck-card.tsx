import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { ChevronRight, Film, ListPlus, Tv } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { useRowItem } from "@/components/tracker-grid";
import { PressableScale } from "@/components/ui/pressable-scale";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { IMG } from "@/lib/tmdb";
import type { TrackerRow } from "@/lib/tracker";

const CARD_HEIGHT = 156;
const POSTER_W = 66;
const POSTER_H = POSTER_W * 1.5;

// Fan positions for the deck, back-to-front: left card, right card, then the front-centre card.
const FAN = [
  { left: 0, top: 14, rotate: "-9deg" },
  { left: 56, top: 14, rotate: "9deg" },
  { left: 28, top: 4, rotate: "0deg" },
] as const;

function DeckPoster({ row, slot }: { row: TrackerRow; slot: (typeof FAN)[number] }) {
  const { data } = useRowItem(row);
  return (
    <View
      style={[
        styles.poster,
        {
          left: slot.left,
          top: slot.top,
          transform: [{ rotate: slot.rotate }],
        },
      ]}
    >
      {data?.poster_path ? (
        <Image
          source={{ uri: IMG(data.poster_path, "w185") ?? "" }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={200}
        />
      ) : null}
    </View>
  );
}

/** Faint full-bleed backdrop of the list's lead title, fading out towards the text side. */
function Backdrop({ row }: { row: TrackerRow }) {
  const { data } = useRowItem(row);
  if (!data?.backdrop_path) return null;
  return (
    <Image
      source={{ uri: IMG(data.backdrop_path, "w780") ?? "" }}
      style={[StyleSheet.absoluteFill, { opacity: 0.35 }]}
      contentFit="cover"
      transition={250}
    />
  );
}

export function ListDeckCard({
  name,
  movies,
  shows,
  total,
  top,
  onPress,
}: {
  name: string;
  movies: number;
  shows: number;
  total: number;
  /** Up to three rows, lead title first. */
  top: TrackerRow[];
  onPress: () => void;
}) {
  // Front-centre slot holds the lead title, so render the deck back-to-front.
  const deck = [top[1], top[2], top[0]];

  return (
    <PressableScale scaleTo={0.98} style={styles.card} onPress={onPress} accessibilityLabel={`Open list ${name}`}>
      {top[0] ? <Backdrop row={top[0]} /> : null}
      <LinearGradient
        colors={[colors.card, "rgba(36,42,49,0.92)", "rgba(36,42,49,0.35)"]}
        locations={[0, 0.5, 1]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.info}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing[1],
          }}
        >
          <ThemedText numberOfLines={1} style={styles.name}>
            {name}
          </ThemedText>
          <ChevronRight size={18} color={colors.mutedForeground} />
        </View>
        <ThemedText variant="muted" style={{ fontSize: 13 }}>
          {total === 0 ? "Empty list" : `${total} ${total === 1 ? "title" : "titles"}`}
        </ThemedText>
        <View style={styles.chips}>
          <View style={styles.chip}>
            <Film size={12} color={colors.primaryMutedForeground} />
            <ThemedText style={styles.chipText}>{movies}</ThemedText>
          </View>
          <View style={styles.chip}>
            <Tv size={12} color={colors.primaryMutedForeground} />
            <ThemedText style={styles.chipText}>{shows}</ThemedText>
          </View>
        </View>
      </View>

      <View style={styles.deck}>
        {top.length ? (
          deck.map((row, i) =>
            row ? <DeckPoster key={`${row.mediaType}-${row.tmdbId}`} row={row} slot={FAN[i]} /> : null,
          )
        ) : (
          <View style={[styles.poster, styles.emptyPoster, { left: FAN[2].left, top: FAN[2].top }]}>
            <ListPlus size={20} color={colors.mutedForeground} />
          </View>
        )}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    height: CARD_HEIGHT,
    borderRadius: radius["2xl"],
    overflow: "hidden",
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: spacing[4],
    paddingRight: spacing[3],
  },
  info: { flex: 1, minWidth: 0, gap: spacing[1] },
  name: {
    fontSize: 20,
    lineHeight: 26,
    fontFamily: fonts.sansBold,
    textTransform: "capitalize",
    flexShrink: 1,
  },
  chips: { flexDirection: "row", gap: spacing[2], marginTop: spacing[2] },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[1],
    paddingHorizontal: spacing[2.5],
    paddingVertical: spacing[1],
    borderRadius: radius.full,
    backgroundColor: "rgba(123,56,1,0.55)",
  },
  chipText: {
    fontSize: 12,
    fontFamily: fonts.sansSemibold,
    color: colors.primaryMutedForeground,
  },
  deck: { width: POSTER_W + 56, height: POSTER_H + 22 },
  poster: {
    position: "absolute",
    width: POSTER_W,
    height: POSTER_H,
    borderRadius: radius.md,
    overflow: "hidden",
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    elevation: 8,
    shadowColor: "#000",
    shadowOpacity: 0.5,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  emptyPoster: {
    alignItems: "center",
    justifyContent: "center",
    borderStyle: "dashed",
    borderColor: "rgba(255,255,255,0.2)",
    backgroundColor: "transparent",
    elevation: 0,
  },
});
