import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { ChevronRight, Clapperboard, Search as SearchIcon, Sparkles, Tags } from "lucide-react-native";

import { Input } from "@/components/ui/input";
import { PressableScale } from "@/components/ui/pressable-scale";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { POPULAR_THEMES, autocompleteSite, stripYear, type SiteSuggestion } from "@/lib/bestsimilar";
import { IMG, feeds } from "@/lib/tmdb";

const POSTER_W = 92;
const POSTER_H = POSTER_W * 1.5;
const POSTER_GAP = 10;

/** Tilted wall of this week's trending posters behind the header. */
function PosterWall() {
  const { width } = useWindowDimensions();
  const { data } = useQuery({ queryKey: ["feed", "trending"], queryFn: feeds.trending, staleTime: 6e5 });
  const posters = (data?.results ?? []).map((r) => IMG(r.poster_path, "w185")).filter((u): u is string => !!u);
  if (posters.length < 6) return null;
  const perRow = Math.ceil((width * 1.6) / (POSTER_W + POSTER_GAP)) + 1;
  const rows = [0, 1, 2, 3].map((r) => Array.from({ length: perRow }, (_, i) => posters[(r * 5 + i) % posters.length]));
  return (
    <View style={styles.wallClip} pointerEvents="none">
      <View style={[styles.wall, { width: width * 1.6, left: -width * 0.3 }]}>
        {rows.map((row, r) => (
          <View key={r} style={[styles.wallRow, { marginLeft: r % 2 ? -POSTER_W / 2 : 0 }]}>
            {row.map((uri, i) => (
              <Image key={i} source={{ uri }} style={styles.wallPoster} contentFit="cover" transition={200} />
            ))}
          </View>
        ))}
      </View>
      <LinearGradient
        colors={["rgba(21,25,31,0.55)", "rgba(21,25,31,0.78)", colors.background]}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={["rgba(251,138,44,0.28)", "rgba(251,138,44,0)"]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.7 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

export default function AiPage() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [tab, setTab] = useState<"tag" | "movie">("tag");
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), q.trim() ? 300 : 0);
    return () => clearTimeout(t);
  }, [q]);

  const { data, isFetching, isError } = useQuery({
    queryKey: ["ai-autocomplete", term],
    queryFn: () => autocompleteSite(term),
    enabled: term.length > 1,
    staleTime: 60 * 60_000,
    placeholderData: (prev) => prev,
  });

  const open = (s: SiteSuggestion) =>
    s.kind === "tag"
      ? router.push({ pathname: "/ai/tag/[slug]", params: { slug: s.slug, name: s.label } })
      : router.push({ pathname: "/ai/movie/[slug]", params: { slug: s.slug, name: stripYear(s.label) } });

  const tags = data?.filter((s) => s.kind === "tag") ?? [];
  const titles = data?.filter((s) => s.kind === "movie") ?? [];
  // If the picked tab is empty but the other one isn't, show the other one rather than nothing.
  const shownTab =
    tab === "tag" && !tags.length && titles.length
      ? "movie"
      : tab === "movie" && !titles.length && tags.length
        ? "tag"
        : tab;
  const shown = shownTab === "tag" ? tags : titles;
  const searching = q.trim().length > 1;

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: spacing[12] }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    >
      <View style={styles.hero}>
        <PosterWall />
        <View style={styles.iconGlow}>
          <LinearGradient
            colors={["#ffb04a", "#fb8a2c", "#e8541c"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.icon}
          >
            <Sparkles size={30} color="#fff" strokeWidth={2.2} />
          </LinearGradient>
        </View>
        <ThemedText style={styles.title}>
          Charvaka <ThemedText style={[styles.title, { color: colors.primary }]}>AI</ThemedText>
        </ThemedText>
        <ThemedText style={styles.lede}>
          Search a theme, trope or mood, like vampires, heist or coming of age, or a title you love, and get matching
          picks.
        </ThemedText>
        <View style={styles.inputWrap}>
          <SearchIcon size={20} color={colors.mutedForeground} style={styles.inputIcon} />
          <Input value={q} onChangeText={setQ} placeholder="A theme, mood, trope or title…" style={styles.input} />
          {isFetching ? <ActivityIndicator color={colors.primary} style={styles.inputSpinner} /> : null}
        </View>
      </View>

      {searching ? (
        <View style={{ paddingHorizontal: spacing[4] }}>
          {data?.length ? (
            <View style={{ marginBottom: spacing[3] }}>
              <SegmentedTabs
                stretch
                value={shownTab}
                onChange={setTab}
                options={[
                  { value: "tag", label: `Themes (${tags.length})` },
                  { value: "movie", label: `Like a title (${titles.length})` },
                ]}
              />
            </View>
          ) : null}
          {isError ? (
            <ThemedText variant="muted" style={styles.note}>
              Couldn't reach the picks service. Try again in a bit.
            </ThemedText>
          ) : data && !data.length && !isFetching ? (
            <ThemedText variant="muted" style={styles.note}>
              No matches for "{term}".
            </ThemedText>
          ) : null}
          {shown.length ? <SuggestionList items={shown} onPress={open} /> : null}
        </View>
      ) : (
        <View style={{ paddingHorizontal: spacing[4] }}>
          <ThemedText variant="eyebrow" style={styles.groupTitle}>
            Popular themes
          </ThemedText>
          <View style={styles.chips}>
            {POPULAR_THEMES.map((t) => (
              <PressableScale
                key={t.slug}
                scaleTo={0.95}
                style={styles.chip}
                onPress={() => router.push({ pathname: "/ai/tag/[slug]", params: { slug: t.slug, name: t.label } })}
              >
                <ThemedText style={styles.chipText}>{t.label}</ThemedText>
              </PressableScale>
            ))}
          </View>
          <ThemedText variant="muted" style={styles.note}>
            Tip: on any movie or show page, tap "AI picks" next to More like this.
          </ThemedText>
        </View>
      )}
    </ScrollView>
  );
}

function SuggestionList({ items, onPress }: { items: SiteSuggestion[]; onPress: (s: SiteSuggestion) => void }) {
  return (
    <View style={styles.list}>
      {items.map((s, i) => (
        <Pressable
          key={s.key}
          onPress={() => onPress(s)}
          style={({ pressed }) => [styles.row, i > 0 && styles.rowBorder, pressed && { backgroundColor: colors.surface2 }]}
        >
          {s.kind === "tag" ? (
            <Tags size={18} color={colors.mutedForeground} />
          ) : (
            <Clapperboard size={18} color={colors.mutedForeground} />
          )}
          <ThemedText numberOfLines={1} style={styles.rowLabel}>
            {s.label}
          </ThemedText>
          <ThemedText variant="muted" style={{ fontSize: 13 }}>
            {s.subtitle}
          </ThemedText>
          <ChevronRight size={18} color={colors.mutedForeground} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    paddingHorizontal: spacing[4],
    paddingTop: spacing[16] + spacing[6],
    paddingBottom: spacing[6],
    alignItems: "center",
    overflow: "hidden",
  },
  wallClip: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden" },
  wall: { position: "absolute", top: -60, gap: POSTER_GAP, transform: [{ rotate: "-12deg" }] },
  wallRow: { flexDirection: "row", gap: POSTER_GAP },
  wallPoster: { width: POSTER_W, height: POSTER_H, borderRadius: radius.md, backgroundColor: colors.card },
  iconGlow: {
    padding: 6,
    borderRadius: 30,
    backgroundColor: "rgba(251,138,44,0.18)",
    borderWidth: 1,
    borderColor: "rgba(251,138,44,0.35)",
    marginBottom: spacing[4],
  },
  icon: { width: 68, height: 68, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 34, lineHeight: 40, fontFamily: fonts.sansBold, color: "#fff" },
  lede: {
    textAlign: "center",
    marginTop: spacing[2],
    fontSize: 15,
    lineHeight: 21,
    maxWidth: 340,
    color: "rgba(255,255,255,0.78)",
  },
  inputWrap: { position: "relative", justifyContent: "center", marginTop: spacing[5], alignSelf: "stretch" },
  inputIcon: { position: "absolute", left: spacing[5], zIndex: 1 },
  inputSpinner: { position: "absolute", right: spacing[4] },
  input: { paddingLeft: spacing[12], paddingRight: spacing[12], height: 52, fontSize: 16 },
  groupTitle: { marginTop: spacing[2], marginBottom: spacing[2.5], marginLeft: spacing[1] },
  list: { borderRadius: radius.xl, backgroundColor: colors.surface, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing[3], paddingHorizontal: spacing[4], paddingVertical: 14 },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  rowLabel: { flex: 1, fontSize: 15 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing[2] },
  chip: {
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2.5],
    borderRadius: radius.full,
    backgroundColor: colors.surface,
  },
  chipText: { fontSize: 14, fontFamily: fonts.sansMedium },
  note: { marginTop: spacing[5], textAlign: "center" },
});
