import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { FlatList, StyleSheet, View } from "react-native";
import { Image } from "expo-image";

import { PressableScale } from "@/components/ui/pressable-scale";
import { SectionHeader } from "@/components/ui/section-header";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { FEATURED_STUDIOS, IMG, getCompany, getNetwork } from "@/lib/tmdb";

export type StudioKind = "company" | "network";

/** Logos are mostly dark-on-transparent, so they sit on a light card the way Moviebase shows networks. */
export function StudioCard({
  id,
  name,
  logoPath,
  kind,
  width = 132,
  showName = false,
}: {
  id: number;
  name: string;
  logoPath: string | null | undefined;
  kind: StudioKind;
  width?: number;
  showName?: boolean;
}) {
  const router = useRouter();
  const logo = IMG(logoPath, "w300");
  return (
    <PressableScale
      scaleTo={0.94}
      onPress={() => router.push({ pathname: "/company/[id]", params: { id: String(id), kind } })}
      style={{ width }}
      accessibilityLabel={name}
    >
      <View style={[styles.card, { height: width * 0.5 }]}>
        {logo ? (
          <Image source={{ uri: logo }} style={styles.logo} contentFit="contain" transition={150} />
        ) : (
          <ThemedText numberOfLines={2} style={styles.fallbackName}>
            {name}
          </ThemedText>
        )}
      </View>
      {showName ? (
        <ThemedText numberOfLines={1} style={styles.name}>
          {name}
        </ThemedText>
      ) : null}
    </PressableScale>
  );
}

export function useFeaturedStudioLogos() {
  return useQuery({
    queryKey: ["studios-featured-logos"],
    queryFn: () =>
      Promise.all(
        FEATURED_STUDIOS.map((s) => (s.kind === "network" ? getNetwork(s.id) : getCompany(s.id)).catch(() => null)),
      ),
    staleTime: 24 * 60 * 60_000,
  });
}

/** Horizontal row of well-known studios (movies) or networks (TV) for Home. */
export function FeaturedStudiosRow({ kind, onSeeAll }: { kind: StudioKind; onSeeAll: () => void }) {
  const { data } = useFeaturedStudioLogos();
  const items = FEATURED_STUDIOS.map((s, i) => ({ ...s, logo: data?.[i]?.logo_path ?? null })).filter(
    (s) => s.kind === kind,
  );
  return (
    <View style={styles.section}>
      <SectionHeader title={kind === "network" ? "Networks" : "Studios"} onPress={onSeeAll} />
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={items}
        keyExtractor={(s) => `${s.kind}-${s.id}`}
        contentContainerStyle={{ paddingHorizontal: spacing[4], gap: spacing[3] }}
        renderItem={({ item }) => <StudioCard id={item.id} name={item.name} logoPath={item.logo} kind={item.kind} />}
      />
    </View>
  );
}

/** "Production" row on a title page: networks first for shows, then production companies. */
export function ProductionRow({
  networks = [],
  companies = [],
}: {
  networks?: { id: number; name: string; logo_path: string | null }[];
  companies?: { id: number; name: string; logo_path: string | null }[];
}) {
  const items = [
    ...networks.map((n) => ({ ...n, kind: "network" as const })),
    ...companies.map((c) => ({ ...c, kind: "company" as const })),
  ].slice(0, 12);
  if (!items.length) return null;
  return (
    <View style={{ paddingTop: spacing[6] }}>
      <SectionHeader title={networks.length ? "Networks & studios" : "Studios"} size="md" />
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={items}
        keyExtractor={(s) => `${s.kind}-${s.id}`}
        contentContainerStyle={{ paddingHorizontal: spacing[4], gap: spacing[3] }}
        renderItem={({ item }) => (
          <StudioCard id={item.id} name={item.name} logoPath={item.logo_path} kind={item.kind} width={120} showName />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { paddingTop: spacing[5], paddingBottom: spacing[1] },
  card: {
    width: "100%",
    borderRadius: radius.xl,
    backgroundColor: "rgba(255,255,255,0.94)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2.5],
  },
  logo: { width: "100%", height: "100%" },
  fallbackName: { color: "#3a3f45", fontFamily: fonts.sansSemibold, fontSize: 13, textAlign: "center" },
  name: { fontSize: 12, marginTop: spacing[1.5], color: colors.mutedForeground, textAlign: "center" },
});
