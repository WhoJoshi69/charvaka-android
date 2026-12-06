import { useMemo, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, SectionList, StyleSheet, View } from "react-native";
import { Image } from "expo-image";

import { PersonFavoriteButton } from "@/components/detail-parts";
import { PressableScale } from "@/components/ui/pressable-scale";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { getMovie, getTv, IMG, type TvDetails } from "@/lib/tmdb";

type Person = { id: number; name: string; profile_path: string | null; role: string };
type Section = { title: string; data: Person[] };

// Departments people usually look for first; everything else follows alphabetically.
const DEPARTMENT_ORDER = ["Creator", "Directing", "Writing", "Production", "Sound", "Camera", "Editing"];

const episodes = (n?: number) => (n ? `${n} episode${n === 1 ? "" : "s"}` : "");
const joinParts = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(" • ");

function groupCrew(entries: { id: number; name: string; profile_path: string | null; department: string; job: string }[]) {
  // One row per person per department, with all of their jobs in that department.
  const byDept = new Map<string, Map<number, Person>>();
  for (const e of entries) {
    const dept = byDept.get(e.department) ?? new Map<number, Person>();
    const existing = dept.get(e.id);
    if (existing) {
      if (e.job && !existing.role.split(", ").includes(e.job)) existing.role += `, ${e.job}`;
    } else {
      dept.set(e.id, { id: e.id, name: e.name, profile_path: e.profile_path, role: e.job });
    }
    byDept.set(e.department, dept);
  }
  const rank = (d: string) => {
    const i = DEPARTMENT_ORDER.indexOf(d);
    return i === -1 ? DEPARTMENT_ORDER.length : i;
  };
  return [...byDept.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([title, people]) => ({ title, data: [...people.values()] }));
}

export default function CreditsPage() {
  const { type, id } = useLocalSearchParams<{ type: string; id: string }>();
  const router = useRouter();
  const isTv = type === "tv";
  const itemId = Number(id);
  const [tab, setTab] = useState<"cast" | "crew">("cast");

  // Same key as the detail page, so this opens instantly from what's already loaded.
  const { data, isLoading } = useQuery({
    queryKey: ["detail", isTv ? "tv" : "movie", itemId],
    queryFn: () => (isTv ? getTv(itemId) : getMovie(itemId)),
    enabled: Number.isFinite(itemId),
  });

  const { title, cast, crew } = useMemo(() => {
    if (!data) return { title: "", cast: [] as Person[], crew: [] as Section[] };
    if (isTv) {
      const show = data as TvDetails;
      const ag = show.aggregate_credits;
      const cast: Person[] = (ag?.cast ?? []).map((c) => ({
        id: c.id,
        name: c.name,
        profile_path: c.profile_path,
        role: joinParts(
          c.roles?.map((r) => r.character).filter(Boolean).join(", "),
          episodes(c.total_episode_count),
        ),
      }));
      const crewEntries = [
        ...(show.created_by ?? []).map((c) => ({
          id: c.id,
          name: c.name,
          profile_path: c.profile_path ?? null,
          department: "Creator",
          job: "Creator",
        })),
        ...(ag?.crew ?? []).flatMap((c) =>
          (c.jobs?.length ? c.jobs : [{ job: "" }]).map((j) => ({
            id: c.id,
            name: c.name,
            profile_path: c.profile_path,
            department: c.department ?? "Crew",
            job: j.job,
          })),
        ),
      ];
      return { title: show.name ?? "", cast, crew: groupCrew(crewEntries) };
    }
    const credits = data.credits;
    return {
      title: data.title ?? "",
      cast: (credits?.cast ?? []).map((c) => ({ id: c.id, name: c.name, profile_path: c.profile_path, role: c.character })),
      crew: groupCrew(
        (credits?.crew ?? []).map((c) => ({
          id: c.id,
          name: c.name,
          profile_path: c.profile_path ?? null,
          department: c.department ?? "Crew",
          job: c.job,
        })),
      ),
    };
  }, [data, isTv]);

  const crewCount = useMemo(() => new Set(crew.flatMap((s) => s.data.map((p) => p.id))).size, [crew]);
  const hasCredits = isTv ? !!data && "aggregate_credits" in data : !!data?.credits;

  if (isLoading || !hasCredits) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const sections: Section[] = tab === "cast" ? (cast.length ? [{ title: "", data: cast }] : []) : crew;

  return (
    <SectionList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: spacing[12] }}
      sections={sections}
      keyExtractor={(p, i) => `${p.id}-${i}`}
      stickySectionHeadersEnabled={false}
      initialNumToRender={14}
      ListHeaderComponent={
        <View style={styles.header}>
          <ThemedText style={styles.title}>Cast & crew</ThemedText>
          {title ? (
            <ThemedText variant="muted" numberOfLines={1} style={{ fontSize: 15 }}>
              {title}
            </ThemedText>
          ) : null}
          <View style={{ marginTop: spacing[4] }}>
            <SegmentedTabs
              stretch
              value={tab}
              onChange={setTab}
              options={[
                { value: "cast", label: `Cast (${cast.length})` },
                { value: "crew", label: `Crew (${crewCount})` },
              ]}
            />
          </View>
        </View>
      }
      renderSectionHeader={({ section }) =>
        section.title ? <ThemedText style={styles.sectionTitle}>{section.title}</ThemedText> : null
      }
      ListEmptyComponent={
        <ThemedText variant="muted" style={styles.empty}>
          No {tab} information available.
        </ThemedText>
      }
      renderItem={({ item: p }) => (
        <PressableScale scaleTo={0.98} onPress={() => router.push(`/person/${p.id}`)} style={styles.row}>
          {p.profile_path ? (
            <Image source={{ uri: IMG(p.profile_path, "w185") ?? "" }} style={styles.avatar} contentFit="cover" transition={120} />
          ) : (
            <View style={[styles.avatar, styles.avatarEmpty]}>
              <ThemedText variant="muted" style={styles.initial}>
                {p.name.slice(0, 1)}
              </ThemedText>
            </View>
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            <ThemedText numberOfLines={1} style={styles.name}>
              {p.name}
            </ThemedText>
            {p.role ? (
              <ThemedText variant="muted" numberOfLines={2} style={styles.role}>
                {p.role}
              </ThemedText>
            ) : null}
          </View>
          <PersonFavoriteButton personId={p.id} personName={p.name} profilePath={p.profile_path} style={styles.fav} />
        </PressableScale>
      )}
    />
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  header: { paddingHorizontal: spacing[4], paddingTop: spacing[2], paddingBottom: spacing[3] },
  title: { fontSize: 30, lineHeight: 36, fontFamily: fonts.sansBold },
  sectionTitle: {
    fontSize: 18,
    fontFamily: fonts.sansBold,
    paddingHorizontal: spacing[4],
    paddingTop: spacing[5],
    paddingBottom: spacing[1],
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
  },
  avatar: { width: 56, height: 56, borderRadius: radius.full, backgroundColor: colors.card },
  avatarEmpty: { alignItems: "center", justifyContent: "center" },
  initial: { fontSize: 20, fontFamily: fonts.sansBold },
  name: { fontSize: 16, fontFamily: fonts.sansMedium },
  role: { fontSize: 13, marginTop: 2 },
  fav: { width: 36, height: 36 },
  empty: { textAlign: "center", padding: spacing[10] },
});
