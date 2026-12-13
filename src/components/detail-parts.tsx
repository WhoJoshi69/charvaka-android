import { useState } from "react";
import { useRouter } from "expo-router";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Bookmark, Check, ChevronLeft, Heart, ListPlus, Play, ThumbsDown } from "lucide-react-native";

import { PressableScale } from "@/components/ui/pressable-scale";
import { SectionHeader } from "@/components/ui/section-header";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { haptics } from "@/lib/haptics";
import { IMG } from "@/lib/tmdb";
import { useLayout } from "@/hooks/use-layout";
import { useFavoriteActorActions, useFavoriteActors } from "@/lib/favorites";

export function PersonFavoriteButton({
  personId,
  personName,
  profilePath,
  style,
}: {
  personId: number;
  personName: string;
  profilePath: string | null | undefined;
  style?: object;
}) {
  const { isFavorite } = useFavoriteActors();
  const { add, remove } = useFavoriteActorActions();
  const favorited = isFavorite(personId);
  const busy = add.isPending || remove.isPending;

  return (
    <Pressable
      onPress={() => {
        if (favorited) remove.mutate(personId);
        else add.mutate({ actor_id: personId, actor_name: personName, actor_image: profilePath ?? null });
      }}
      style={[styles.favButton, style]}
    >
      <Heart size={14} color={favorited ? colors.primary : colors.foreground} fill={favorited ? colors.primary : "transparent"} />
    </Pressable>
  );
}

/** TMDB score shown as a percentage, the way Moviebase lists its rating sources under the title. */
function TmdbScore({ vote }: { vote?: number | null }) {
  if (!vote) return null;
  return (
    <View style={styles.scoreRow}>
      <View style={styles.tmdbBadge}>
        <ThemedText style={styles.tmdbBadgeText}>TMDB</ThemedText>
      </View>
      <ThemedText style={styles.scoreText}>{Math.round(vote * 10)}%</ThemedText>
    </View>
  );
}

function Overview({ tagline, overview, inline }: { tagline?: string | null; overview?: string; inline?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const [clamped, setClamped] = useState(false);
  if (!overview && !tagline) return null;

  return (
    <View style={inline ? styles.overviewInline : styles.overview}>
      {tagline ? <ThemedText style={styles.tagline}>{tagline}</ThemedText> : null}
      {overview ? (
        <>
          <ThemedText
            variant="muted"
            style={styles.overviewText}
            numberOfLines={expanded ? undefined : 3}
            onTextLayout={(e) => {
              if (!expanded && e.nativeEvent.lines.length >= 3) setClamped(true);
            }}
          >
            {overview}
          </ThemedText>
          {clamped ? (
            <Pressable onPress={() => setExpanded((v) => !v)} style={styles.moreChip} hitSlop={8}>
              <ThemedText style={styles.moreText}>{expanded ? "LESS" : "MORE"}</ThemedText>
            </Pressable>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

export function DetailHero({
  title,
  logo: _logo,
  tagline,
  backdrop,
  poster,
  facts,
  genres,
  vote,
  overview,
  actions,
  extra,
}: {
  title: string;
  logo?: string | null;
  tagline?: string | null;
  backdrop?: string | null;
  poster?: string | null;
  facts: (React.ReactNode | null)[];
  genres?: { id: number; name: string }[];
  vote?: number | null;
  overview?: string;
  actions?: React.ReactNode;
  extra?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { width, wide } = useLayout();
  const artUri = IMG(backdrop, wide ? "w1280" : "w780") ?? IMG(poster, "w342");
  const posterUri = IMG(poster, "w500");
  const posterWidth = wide ? Math.min(240, width * 0.28) : Math.min(200, width * 0.5);
  const shownFacts = facts.filter(Boolean);

  const genreChips = genres?.length ? (
    <View style={[styles.genreRow, wide && styles.genreRowInline]}>
      {genres.map((g) => (
        <View key={g.id} style={styles.genreChip}>
          <ThemedText style={styles.genreText}>{g.name}</ThemedText>
        </View>
      ))}
    </View>
  ) : null;

  // Tablets and landscape: poster on the left, everything else beside it.
  if (wide) {
    return (
      <View>
        <View style={[styles.artWrap, { height: insets.top + posterWidth * 1.5 + 80 }]}>
          {artUri ? <Image source={{ uri: artUri }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={18} /> : null}
          <LinearGradient
            colors={["rgba(21,25,31,0.55)", "rgba(21,25,31,0.8)", colors.background]}
            locations={[0, 0.6, 1]}
            style={StyleSheet.absoluteFill}
          />
        </View>
        <View style={[styles.wideHead, { paddingTop: insets.top + 56, paddingHorizontal: spacing[6] }]}>
          <View style={[styles.posterShadow, { width: posterWidth, height: posterWidth * 1.5 }]}>
            {posterUri ? (
              <Image source={{ uri: posterUri }} style={styles.poster} contentFit="cover" transition={200} />
            ) : (
              <View style={[styles.poster, { backgroundColor: colors.card }]} />
            )}
          </View>
          <View style={styles.wideInfo}>
            <ThemedText style={[styles.titleText, styles.titleTextWide]}>{title}</ThemedText>
            {shownFacts.length ? (
              <View style={[styles.factsRow, styles.factsRowWide]}>
                {shownFacts.map((f, i) => (
                  <View key={i} style={styles.factItem}>
                    {i > 0 ? <ThemedText variant="muted" style={styles.factText}> • </ThemedText> : null}
                    {typeof f === "string" ? (
                      <ThemedText variant="muted" style={styles.factText}>
                        {f}
                      </ThemedText>
                    ) : (
                      f
                    )}
                  </View>
                ))}
              </View>
            ) : null}
            <TmdbScore vote={vote} />
            {actions ? <View style={[styles.actions, styles.actionsWide]}>{actions}</View> : null}
            {extra ? <View style={styles.extraWide}>{extra}</View> : null}
            <Overview tagline={tagline} overview={overview} inline />
            {genreChips}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View>
      {/* Blurred artwork wash behind the poster, fading into the page */}
      <View style={[styles.artWrap, { height: insets.top + posterWidth * 1.5 + 40 }]}>
        {artUri ? (
          <Image source={{ uri: artUri }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={18} />
        ) : null}
        <LinearGradient
          colors={["rgba(21,25,31,0.55)", "rgba(21,25,31,0.8)", colors.background]}
          locations={[0, 0.6, 1]}
          style={StyleSheet.absoluteFill}
        />
      </View>

      <View style={[styles.head, { paddingTop: insets.top + 12 }]}>
        <View style={[styles.posterShadow, { width: posterWidth, height: posterWidth * 1.5 }]}>
          {posterUri ? (
            <Image source={{ uri: posterUri }} style={styles.poster} contentFit="cover" transition={200} />
          ) : (
            <View style={[styles.poster, { backgroundColor: colors.card }]} />
          )}
        </View>

        <ThemedText style={styles.titleText}>{title}</ThemedText>

        {shownFacts.length ? (
          <View style={styles.factsRow}>
            {shownFacts.map((f, i) => (
              <View key={i} style={styles.factItem}>
                {i > 0 ? <ThemedText variant="muted" style={styles.factText}> • </ThemedText> : null}
                {typeof f === "string" ? (
                  <ThemedText variant="muted" style={styles.factText}>
                    {f}
                  </ThemedText>
                ) : (
                  f
                )}
              </View>
            ))}
          </View>
        ) : null}

        <TmdbScore vote={vote} />

        {actions ? <View style={styles.actions}>{actions}</View> : null}
        {extra}
      </View>

      <Overview tagline={tagline} overview={overview} />

      {genreChips}
    </View>
  );
}

/** One round button inside the action bar; `active` paints it with the soft orange wash. */
function ActionButton({
  active,
  danger,
  onPress,
  children,
  label,
}: {
  active?: boolean;
  /** Active state uses the red wash instead of orange (e.g. "didn't like the trailer"). */
  danger?: boolean;
  onPress?: () => void;
  children: React.ReactNode;
  label: string;
}) {
  return (
    <PressableScale
      onPress={() => {
        haptics.tap();
        onPress?.();
      }}
      accessibilityLabel={label}
      hitSlop={4}
      scaleTo={0.86}
      style={[styles.actionBtn, active && (danger ? styles.actionBtnDanger : styles.actionBtnActive)]}
    >
      {children}
    </PressableScale>
  );
}

/**
 * Moviebase's pill-shaped action bar under the title: watched, watchlist, lists, didn't-like-trailer, trailer.
 * `listTrigger` wraps the list button in whatever opens the tracker sheet.
 */
export function DetailActionBar({
  watched,
  watchlist,
  inLists,
  dislikedTrailer,
  onToggleWatched,
  onToggleWatchlist,
  onToggleDislikedTrailer,
  renderListTrigger,
  onTrailer,
}: {
  watched: boolean;
  watchlist: boolean;
  inLists: boolean;
  dislikedTrailer: boolean;
  onToggleWatched: () => void;
  onToggleWatchlist: () => void;
  onToggleDislikedTrailer: () => void;
  renderListTrigger: (button: React.ReactNode) => React.ReactNode;
  onTrailer?: () => void;
}) {
  const tint = (on: boolean) => (on ? colors.primary : colors.foreground);
  return (
    <View style={styles.actionBar}>
      <ActionButton label={watched ? "Remove from watched" : "Mark watched"} active={watched} onPress={onToggleWatched}>
        <Check size={24} color={tint(watched)} strokeWidth={2.4} />
      </ActionButton>
      <ActionButton label={watchlist ? "Remove from watchlist" : "Add to watchlist"} active={watchlist} onPress={onToggleWatchlist}>
        <Bookmark size={22} color={tint(watchlist)} fill={watchlist ? colors.primary : "transparent"} strokeWidth={2.2} />
      </ActionButton>
      {renderListTrigger(
        <View style={[styles.actionBtn, inLists && styles.actionBtnActive]}>
          <ListPlus size={23} color={tint(inLists)} strokeWidth={2.2} />
        </View>,
      )}
      <ActionButton
        label={dislikedTrailer ? "Remove from didn't like the trailer" : "Didn't like the trailer"}
        active={dislikedTrailer}
        danger
        onPress={onToggleDislikedTrailer}
      >
        <ThumbsDown
          size={21}
          color={dislikedTrailer ? colors.destructive : colors.foreground}
          fill={dislikedTrailer ? colors.destructive : "transparent"}
          strokeWidth={2.2}
        />
      </ActionButton>
      {onTrailer ? (
        <ActionButton label="Play trailer" onPress={onTrailer}>
          <Play size={21} color={colors.foreground} fill={colors.foreground} />
        </ActionButton>
      ) : null}
    </View>
  );
}

/** Small outlined pills under the action bar, e.g. "Watched", "In watchlist", list names. */
export function StatusPills({ items }: { items: { icon?: React.ReactNode; label: string }[] }) {
  if (!items.length) return null;
  return (
    <View style={styles.pillRow}>
      {items.map((p) => (
        <View key={p.label} style={styles.pill}>
          {p.icon}
          <ThemedText style={styles.pillText}>{p.label}</ThemedText>
        </View>
      ))}
    </View>
  );
}

export function CastRow({
  cast,
  onSeeAll,
}: {
  cast: { id: number; name: string; character?: string; profile_path: string | null }[];
  /** Opens the full cast & crew page; shown as a chevron next to the heading. */
  onSeeAll?: () => void;
}) {
  const router = useRouter();
  if (!cast.length) return null;

  return (
    <View style={styles.section}>
      <SectionHeader title="Cast" size="md" onPress={onSeeAll} />
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={cast.slice(0, 18)}
        keyExtractor={(p, i) => `${p.id}-${i}`}
        contentContainerStyle={{ paddingHorizontal: spacing[4], gap: spacing[4] }}
        renderItem={({ item: p }) => (
          <Pressable style={styles.castCard} onPress={() => router.push(`/person/${p.id}`)}>
            <View>
              {p.profile_path ? (
                <Image source={{ uri: IMG(p.profile_path, "w185") ?? "" }} style={styles.castImage} contentFit="cover" />
              ) : (
                <View style={[styles.castImage, { alignItems: "center", justifyContent: "center" }]}>
                  <ThemedText variant="muted" style={{ fontSize: 22, fontFamily: fonts.sansBold }}>
                    {p.name.slice(0, 1)}
                  </ThemedText>
                </View>
              )}
              <PersonFavoriteButton personId={p.id} personName={p.name} profilePath={p.profile_path} style={styles.castFav} />
            </View>
            <ThemedText numberOfLines={1} style={styles.castName}>
              {p.name}
            </ThemedText>
            <ThemedText variant="muted" numberOfLines={1} style={styles.castRole}>
              {p.character}
            </ThemedText>
          </Pressable>
        )}
      />
    </View>
  );
}

export function FactPanel({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  return (
    <View style={styles.factPanel}>
      {items.map((i, idx) => (
        <View key={i.label} style={[styles.factPanelItem, idx > 0 && styles.factPanelDivider]}>
          <ThemedText variant="muted" style={{ fontSize: 14 }}>
            {i.label}
          </ThemedText>
          <View style={{ flexShrink: 1, alignItems: "flex-end" }}>
            {typeof i.value === "string" ? (
              <ThemedText style={{ fontFamily: fonts.sansMedium, textAlign: "right" }}>{i.value}</ThemedText>
            ) : (
              i.value
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

export function BackLink({ label }: { label: string }) {
  const router = useRouter();
  return (
    <Pressable onPress={() => router.back()} style={styles.backLink}>
      <ChevronLeft size={16} color={colors.mutedForeground} />
      <ThemedText variant="muted">{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  artWrap: { position: "absolute", top: 0, left: 0, right: 0, overflow: "hidden" },
  head: { alignItems: "center", paddingHorizontal: spacing[4] },
  wideHead: { flexDirection: "row", alignItems: "flex-start", gap: spacing[8] },
  wideInfo: { flex: 1, alignItems: "flex-start", paddingTop: spacing[2] },
  titleTextWide: { marginTop: 0, textAlign: "left", fontSize: 32, lineHeight: 38 },
  factsRowWide: { justifyContent: "flex-start" },
  actionsWide: { alignItems: "flex-start" },
  extraWide: { alignSelf: "flex-start" },
  overviewInline: { marginTop: spacing[5], maxWidth: 720 },
  genreRowInline: { paddingHorizontal: 0 },
  posterShadow: {
    borderRadius: radius.xl,
    backgroundColor: colors.card,
    shadowColor: "#000",
    shadowOpacity: 0.6,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 14,
  },
  poster: { width: "100%", height: "100%", borderRadius: radius.xl },
  titleText: {
    marginTop: spacing[5],
    fontFamily: fonts.sansBold,
    fontSize: 28,
    lineHeight: 34,
    textAlign: "center",
    color: colors.foreground,
  },
  factsRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", marginTop: spacing[2] },
  factItem: { flexDirection: "row", alignItems: "center" },
  factText: { fontSize: 15 },
  scoreRow: { flexDirection: "row", alignItems: "center", gap: spacing[2], marginTop: spacing[3] },
  tmdbBadge: { backgroundColor: "#01b4e4", borderRadius: 4, paddingHorizontal: 4, paddingVertical: 1 },
  tmdbBadgeText: { fontSize: 10, fontFamily: fonts.sansBold, color: "#0d253f", letterSpacing: 0.3 },
  scoreText: { fontFamily: fonts.sansMedium, fontSize: 16 },
  actions: { marginTop: spacing[5], alignItems: "center" },
  actionBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[1.5],
    padding: 6,
    borderRadius: radius.full,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  actionBtn: {
    width: 54,
    height: 54,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  actionBtnActive: { backgroundColor: colors.primarySoft },
  actionBtnDanger: { backgroundColor: "rgba(239,75,75,0.18)" },
  pillRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: spacing[2], marginTop: spacing[3] },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    backgroundColor: colors.card,
    borderRadius: radius.full,
    paddingHorizontal: spacing[3],
    paddingVertical: 5,
  },
  pillText: { fontSize: 13, fontFamily: fonts.sansMedium, color: colors.mutedForeground },
  overview: { paddingHorizontal: spacing[4], marginTop: spacing[6] },
  tagline: { fontFamily: fonts.sansBold, fontSize: 16, marginBottom: spacing[2] },
  overviewText: { fontSize: 15, lineHeight: 22 },
  moreChip: {
    alignSelf: "flex-end",
    marginTop: -2,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingHorizontal: spacing[2],
    paddingVertical: 2,
  },
  moreText: { fontFamily: fonts.sansBold, fontSize: 13, color: colors.primary },
  genreRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing[2.5], marginTop: spacing[4], paddingHorizontal: spacing[4] },
  genreChip: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2.5],
  },
  genreText: { fontSize: 15 },
  section: { paddingTop: spacing[6] },
  castCard: { width: 96, alignItems: "center" },
  castImage: { width: 88, height: 88, borderRadius: radius.full, backgroundColor: colors.card },
  castFav: { position: "absolute", right: -2, bottom: -2 },
  castName: { marginTop: spacing[2], fontSize: 14, fontFamily: fonts.sansMedium, textAlign: "center" },
  castRole: { fontSize: 12, textAlign: "center" },
  factPanel: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    paddingHorizontal: spacing[4],
    marginHorizontal: spacing[4],
  },
  factPanelItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing[4],
    paddingVertical: 14,
  },
  factPanelDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "rgba(255,255,255,0.10)" },
  backLink: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing[4], paddingVertical: spacing[2] },
  favButton: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(21,25,31,0.85)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
});
