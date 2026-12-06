import { useState } from "react";
import { useRouter } from "expo-router";
import { FlatList, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { format, isToday, isTomorrow, parseISO } from "date-fns";

import { Shimmer } from "@/components/shimmer";
import { PressableScale } from "@/components/ui/pressable-scale";
import { TrackerMenu } from "@/components/tracker-menu";
import { SectionHeader } from "@/components/ui/section-header";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { IMG, dateOf, kindOf, titleOf, type MediaKind, type TmdbItem } from "@/lib/tmdb";
import { rowFromItem, useVisibleItems } from "@/lib/tracker";

const CARD_WIDTH = 236;

/** "Today", "Tomorrow", "Fri, 21 Aug" or "Aug 23, 2026" depending on distance. */
export function friendlyDate(iso: string | null | undefined) {
  if (!iso) return null;
  const d = parseISO(iso);
  if (Number.isNaN(d.getTime())) return null;
  if (isToday(d)) return "Today";
  if (isTomorrow(d)) return "Tomorrow";
  const days = (d.getTime() - Date.now()) / 864e5;
  if (days > 0 && days < 7) return format(d, "EEE, d MMM");
  return format(d, "MMM d, yyyy");
}

/** Landscape still with an orange date badge, like Moviebase's "Upcoming episodes" row. */
export function BackdropCard({
  item,
  kind: kindProp,
  badge,
  subtitle,
  width = CARD_WIDTH,
}: {
  item: TmdbItem;
  kind?: MediaKind;
  badge?: string | null;
  subtitle?: string;
  width?: number;
}) {
  const router = useRouter();
  const kind = kindProp ?? kindOf(item);
  const still = IMG(item.backdrop_path, "w780") ?? IMG(item.poster_path, "w500");
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <PressableScale
      style={{ width }}
      scaleTo={0.97}
      onPress={() => router.push(kind === "movie" ? `/movie/${item.id}` : `/tv/${item.id}`)}
      onLongPress={() => setMenuOpen(true)}
      delayLongPress={350}
    >
      <TrackerMenu
        tmdbId={item.id}
        mediaType={kind === "movie" ? "movie" : "show"}
        makeRow={(list) => rowFromItem(item, kind, list)}
        title={titleOf(item)}
        open={menuOpen}
        onOpenChange={setMenuOpen}
      />
      <View style={[styles.still, { width, height: width * 0.5625 }]}>
        {still ? <Image source={{ uri: still }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} /> : null}
        {badge ? (
          <View style={styles.badge}>
            <ThemedText style={[styles.badgeText, /^(Today|Tomorrow)/.test(badge) && styles.badgeTextHot]}>
              {badge}
            </ThemedText>
          </View>
        ) : null}
      </View>
      <ThemedText numberOfLines={1} style={styles.title}>
        {titleOf(item)}
      </ThemedText>
      {subtitle ? (
        <ThemedText variant="muted" numberOfLines={1} style={styles.sub}>
          {subtitle}
        </ThemedText>
      ) : null}
    </PressableScale>
  );
}

export function BackdropRow({
  title,
  items,
  kind,
  isLoading,
  badgeFor = (i) => friendlyDate(dateOf(i)),
  subtitleFor,
}: {
  title: string;
  items?: TmdbItem[];
  kind?: MediaKind;
  isLoading?: boolean;
  badgeFor?: (item: TmdbItem) => string | null;
  subtitleFor?: (item: TmdbItem) => string | undefined;
}) {
  const data = useVisibleItems(items, kind).filter((i) => i.backdrop_path).slice(0, 15);

  return (
    <View style={styles.section}>
      <SectionHeader title={title} />
      {isLoading ? (
        <View style={styles.skeletonRow}>
          {[0, 1].map((i) => (
            <Shimmer key={i} style={{ width: CARD_WIDTH, height: CARD_WIDTH * 0.5625, borderRadius: radius.xl }} />
          ))}
        </View>
      ) : (
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={data}
          keyExtractor={(i) => String(i.id)}
          contentContainerStyle={{ paddingHorizontal: spacing[4], gap: spacing[3] }}
          renderItem={({ item }) => (
            <BackdropCard item={item} kind={kind} badge={badgeFor(item)} subtitle={subtitleFor?.(item)} />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { paddingTop: spacing[5], paddingBottom: spacing[1] },
  skeletonRow: { flexDirection: "row", gap: spacing[3], paddingHorizontal: spacing[4] },
  still: { borderRadius: radius.xl, overflow: "hidden", backgroundColor: colors.card },
  badge: {
    position: "absolute",
    left: spacing[2.5],
    bottom: spacing[2.5],
    backgroundColor: "rgba(21,25,31,0.82)",
    borderRadius: radius.md,
    paddingHorizontal: spacing[2],
    paddingVertical: 3,
  },
  badgeText: { fontFamily: fonts.sansBold, fontSize: 14, color: colors.foreground },
  badgeTextHot: { color: colors.primary },
  title: { marginTop: spacing[2], fontSize: 15, paddingHorizontal: 2 },
  sub: { fontSize: 13, paddingHorizontal: 2, marginTop: 1 },
});
