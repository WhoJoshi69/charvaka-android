import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { Search as SearchIcon, SearchX } from "lucide-react-native";

import { Shimmer } from "@/components/shimmer";
import { StudioCard, useFeaturedStudioLogos } from "@/components/studio-logo";
import { Input } from "@/components/ui/input";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { FEATURED_STUDIOS, searchCompanies } from "@/lib/tmdb";

const COLUMNS = 2;
const GAP = spacing[3];

export default function StudiosPage() {
  const { width } = useWindowDimensions();
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), q.trim() ? 300 : 0);
    return () => clearTimeout(t);
  }, [q]);

  const cardWidth = (width - spacing[4] * 2 - GAP * (COLUMNS - 1)) / COLUMNS;
  const featured = useFeaturedStudioLogos();
  const search = useQuery({
    queryKey: ["studios-search", term],
    queryFn: () => searchCompanies(term),
    enabled: term.length > 1,
    staleTime: 3e5,
  });

  const searching = term.length > 1;
  const withLogos = FEATURED_STUDIOS.map((s, i) => ({ ...s, logo: featured.data?.[i]?.logo_path ?? null }));
  const groups = [
    { title: "Studios", items: withLogos.filter((s) => s.kind === "company") },
    { title: "Networks", items: withLogos.filter((s) => s.kind === "network") },
  ];

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: spacing[12] }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    >
      <View style={styles.header}>
        <ThemedText variant="eyebrow" style={{ color: colors.primary }}>
          Browse
        </ThemedText>
        <ThemedText style={styles.title}>Studios</ThemedText>
        <ThemedText variant="muted">Movie studios and TV networks: pick one to see everything they've made.</ThemedText>
        <View style={styles.inputWrap}>
          <SearchIcon size={20} color={colors.mutedForeground} style={styles.inputIcon} />
          <Input value={q} onChangeText={setQ} placeholder="Search studios & networks" style={styles.input} />
        </View>
      </View>

      {searching ? (
        search.isLoading ? (
          <View style={styles.grid}>
            {Array.from({ length: 6 }).map((_, i) => (
              <Shimmer key={i} style={{ width: cardWidth, height: cardWidth * 0.5, borderRadius: radius.xl }} />
            ))}
          </View>
        ) : !search.data?.results.length ? (
          <View style={styles.empty}>
            <SearchX size={22} color={colors.mutedForeground} />
            <ThemedText variant="muted" style={{ marginTop: spacing[2] }}>
              No studios found for "{term}".
            </ThemedText>
          </View>
        ) : (
          <View style={styles.grid}>
            {search.data.results.map((c) => (
              <StudioCard key={c.id} id={c.id} name={c.name} logoPath={c.logo_path} kind="company" width={cardWidth} showName />
            ))}
          </View>
        )
      ) : (
        groups.map((g) => (
          <View key={g.title} style={{ marginTop: spacing[4] }}>
            <ThemedText style={styles.groupTitle}>{g.title}</ThemedText>
            <View style={styles.grid}>
              {g.items.map((s) => (
                <StudioCard key={`${s.kind}-${s.id}`} id={s.id} name={s.name} logoPath={s.logo} kind={s.kind} width={cardWidth} showName />
              ))}
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing[4], paddingTop: spacing[2], paddingBottom: spacing[2] },
  title: { fontSize: 30, lineHeight: 36, fontFamily: fonts.sansBold },
  inputWrap: { position: "relative", justifyContent: "center", marginTop: spacing[4] },
  inputIcon: { position: "absolute", left: spacing[5], zIndex: 1 },
  input: { paddingLeft: spacing[12], height: 52, fontSize: 16 },
  groupTitle: { fontSize: 20, fontFamily: fonts.sansBold, paddingHorizontal: spacing[4], marginBottom: spacing[3] },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: GAP,
    rowGap: spacing[4],
    paddingHorizontal: spacing[4],
    marginTop: spacing[2],
  },
  empty: { alignItems: "center", paddingVertical: spacing[16] },
});
