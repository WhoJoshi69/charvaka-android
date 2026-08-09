import { FlatList, StyleSheet, View } from "react-native";

import { MediaCard, MediaCardSkeleton } from "@/components/media-card";
import { ThemedText } from "@/components/ui/themed-text";
import { spacing } from "@/constants/theme";
import type { MediaKind, TmdbItem } from "@/lib/tmdb";

const CARD_WIDTH = 150;
const GAP = spacing[4];

export function MediaRow({
  title,
  eyebrow,
  items,
  kind,
  isLoading,
}: {
  title: string;
  eyebrow?: string;
  items?: TmdbItem[];
  kind?: MediaKind;
  isLoading?: boolean;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.header}>
        {eyebrow ? <ThemedText variant="eyebrow">{eyebrow}</ThemedText> : null}
        <ThemedText variant="display" style={styles.title}>
          {title}
        </ThemedText>
      </View>

      {isLoading ? (
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={Array.from({ length: 6 })}
          keyExtractor={(_, i) => `skeleton-${i}`}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={{ width: GAP }} />}
          renderItem={() => <MediaCardSkeleton width={CARD_WIDTH} />}
        />
      ) : (
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={(items ?? []).slice(0, 20)}
          keyExtractor={(item, i) => `${item.id}-${i}`}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={{ width: GAP }} />}
          renderItem={({ item, index }) => <MediaCard item={item} kind={kind} index={index} width={CARD_WIDTH} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { paddingVertical: spacing[3] },
  header: { paddingHorizontal: spacing[4], marginBottom: spacing[3] },
  title: { fontSize: 26 },
  listContent: { paddingHorizontal: spacing[4] },
});
