import { useState } from "react";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { ClipboardPaste, ListVideo, X } from "lucide-react-native";

import { LetterboxdListCard } from "@/components/letterboxd-card";
import { Shimmer } from "@/components/shimmer";
import { Input } from "@/components/ui/input";
import { PressableScale } from "@/components/ui/pressable-scale";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { getPopularLists, parseListInput, useRecentLists, type ListRef } from "@/lib/letterboxd";

export default function LetterboxdPage() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { recent, forget } = useRecentLists();
  const popular = useQuery({ queryKey: ["letterboxd-popular"], queryFn: getPopularLists, staleTime: 24 * 60 * 60_000 });

  const openRef = (ref: ListRef) =>
    router.push({ pathname: "/letterboxd/[owner]/[slug]", params: { owner: ref.owner, slug: ref.slug } });

  const submit = (text = value) => {
    const ref = parseListInput(text);
    if (!ref) {
      setError("Paste a list link (letterboxd.com/user/list/name) or type user/list-name.");
      return;
    }
    setError(null);
    openRef(ref);
  };

  const paste = async () => {
    const text = (await Clipboard.getStringAsync()).trim();
    if (!text) return;
    setValue(text);
    if (parseListInput(text)) submit(text);
  };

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
        <ThemedText style={styles.title}>Letterboxd lists</ThemedText>
        <ThemedText variant="muted">Open any public Letterboxd list and browse it here, matched to TMDB.</ThemedText>

        <View style={styles.inputRow}>
          <Input
            value={value}
            onChangeText={(t) => {
              setValue(t);
              setError(null);
            }}
            onSubmitEditing={() => submit()}
            returnKeyType="go"
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="List link or user/list-name"
            style={styles.input}
          />
          <PressableScale scaleTo={0.94} onPress={value.trim() ? () => submit() : paste} style={styles.go}>
            {value.trim() ? (
              <ThemedText style={styles.goText}>Open</ThemedText>
            ) : (
              <>
                <ClipboardPaste size={18} color={colors.primaryForeground} />
                <ThemedText style={styles.goText}>Paste</ThemedText>
              </>
            )}
          </PressableScale>
        </View>
        {error ? <ThemedText style={styles.error}>{error}</ThemedText> : null}
      </View>

      {recent.length ? (
        <View style={styles.section}>
          <ThemedText variant="eyebrow" style={styles.sectionTitle}>
            Recently opened
          </ThemedText>
          <View style={styles.list}>
            {recent.map((l, i) => (
              <Pressable
                key={`${l.owner}/${l.slug}`}
                onPress={() => openRef(l)}
                style={({ pressed }) => [styles.row, i > 0 && styles.rowBorder, pressed && { backgroundColor: colors.surface2 }]}
              >
                <ListVideo size={18} color={colors.mutedForeground} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <ThemedText numberOfLines={1} style={{ fontSize: 15, fontFamily: fonts.sansMedium }}>
                    {l.title}
                  </ThemedText>
                  <ThemedText variant="muted" numberOfLines={1} style={{ fontSize: 13 }}>
                    by {l.ownerName}
                    {l.count ? ` • ${l.count} titles` : ""}
                  </ThemedText>
                </View>
                <Pressable onPress={() => forget(l)} hitSlop={10} accessibilityLabel={`Remove ${l.title}`}>
                  <X size={18} color={colors.mutedForeground} />
                </Pressable>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <ThemedText variant="eyebrow" style={styles.sectionTitle}>
          Popular lists
        </ThemedText>
        {popular.isLoading ? (
          <View style={{ gap: spacing[3] }}>
            {[0, 1, 2, 3].map((i) => (
              <Shimmer key={i} style={{ height: 105, borderRadius: radius.xl }} />
            ))}
          </View>
        ) : popular.isError ? (
          <ThemedText variant="muted" style={styles.note}>
            Couldn't load popular lists right now. You can still paste a list link above.
          </ThemedText>
        ) : (
          <View style={{ gap: spacing[3] }}>
            {popular.data?.map((l) => <LetterboxdListCard key={`${l.owner}/${l.slug}`} list={l} />)}
          </View>
        )}
        <ThemedText variant="muted" style={styles.note}>
          Letterboxd doesn't allow searching lists from apps, so find one on letterboxd.com and share or paste its link
          here.
        </ThemedText>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing[4], paddingTop: spacing[2] },
  title: { fontSize: 30, lineHeight: 36, fontFamily: fonts.sansBold },
  inputRow: { flexDirection: "row", gap: spacing[2], marginTop: spacing[4] },
  input: { flex: 1, height: 52, fontSize: 16 },
  go: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[1.5],
    height: 52,
    paddingHorizontal: spacing[5],
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  goText: { color: colors.primaryForeground, fontFamily: fonts.sansBold, fontSize: 15 },
  error: { color: colors.destructive, marginTop: spacing[2], marginLeft: spacing[1], fontSize: 13 },
  section: { paddingHorizontal: spacing[4], marginTop: spacing[6] },
  sectionTitle: { marginBottom: spacing[2.5], marginLeft: spacing[1] },
  list: { borderRadius: radius.xl, backgroundColor: colors.surface, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing[3], paddingHorizontal: spacing[4], paddingVertical: 12 },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  note: { marginTop: spacing[4], textAlign: "center", fontSize: 13 },
});
