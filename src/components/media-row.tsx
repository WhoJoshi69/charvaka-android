import { FlatList, StyleSheet, View } from "react-native";

import { MediaCard, MediaCardSkeleton } from "@/components/media-card";
import { SectionHeader } from "@/components/ui/section-header";
import { spacing } from "@/constants/theme";
import { type MediaKind, type TmdbItem } from "@/lib/tmdb";
import { useVisibleItems } from "@/lib/tracker";

const CARD_WIDTH = 120;
const GAP = spacing[3];

export function MediaRow({
  title,
  items,
  kind,
  isLoading,
  onSeeAll,
}: {
  title: string;
  onSeeAll?: () => void;
  items?: TmdbItem[];
  kind?: MediaKind;
  isLoading?: boolean;
}) {
  const visible = useVisibleItems(items, kind);
  return (
    <View style={styles.section}>
      <SectionHeader title={title} onPress={onSeeAll} />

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
          data={visible.slice(0, 20)}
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
  section: { paddingTop: spacing[5], paddingBottom: spacing[1] },
  listContent: { paddingHorizontal: spacing[4] },
});
