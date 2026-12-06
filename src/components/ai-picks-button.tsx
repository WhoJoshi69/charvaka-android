import { useState } from "react";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { ActivityIndicator, StyleSheet } from "react-native";
import { Sparkles } from "lucide-react-native";

import { PressableScale } from "@/components/ui/pressable-scale";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { findSiteSlug } from "@/lib/bestsimilar";
import { haptics } from "@/lib/haptics";
import { titleOf, type MediaKind, type TmdbItem } from "@/lib/tmdb";
import { toast } from "@/lib/toast";

/** "AI picks" pill for a detail page: finds the title on bestsimilar and opens its similar-titles grid. */
export function AiPicksButton({ item, kind }: { item: TmdbItem; kind: MediaKind }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);

  const go = async () => {
    haptics.tap();
    setBusy(true);
    try {
      const slug = await qc.fetchQuery({
        queryKey: ["ai-slug", kind, item.id],
        queryFn: () => findSiteSlug(item, kind),
        staleTime: Infinity,
      });
      if (slug) router.push({ pathname: "/ai/movie/[slug]", params: { slug, name: titleOf(item) } });
      else toast.error("No AI picks for this title yet");
    } catch {
      toast.error("Couldn't reach the picks service");
    } finally {
      setBusy(false);
    }
  };

  return (
    <PressableScale scaleTo={0.95} onPress={go} style={styles.pill} accessibilityLabel="AI picks like this">
      {busy ? <ActivityIndicator size="small" color={colors.primary} /> : <Sparkles size={14} color={colors.primary} />}
      <ThemedText style={styles.text}>AI picks</ThemedText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[1.5],
    paddingHorizontal: spacing[3],
    height: 32,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
  },
  text: { fontSize: 13, fontFamily: fonts.sansMedium, color: colors.primary },
});
