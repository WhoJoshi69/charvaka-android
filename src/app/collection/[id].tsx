import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, FlatList, StyleSheet, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";

import { MediaCard } from "@/components/media-card";
import { BackLink } from "@/components/detail-parts";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, spacing } from "@/constants/theme";
import { getCollection, IMG } from "@/lib/tmdb";

export default function CollectionPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const collectionId = Number(id);
  const { data: collection, isLoading } = useQuery({
    queryKey: ["collection", collectionId],
    queryFn: () => getCollection(collectionId),
    enabled: Number.isFinite(collectionId),
  });
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = (windowWidth - spacing[4] * 2 - spacing[4]) / 2;

  if (isLoading || !collection) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const backdrop = IMG(collection.backdrop_path, "original");
  const parts = [...collection.parts].sort((a, b) => (a.release_date ?? "").localeCompare(b.release_date ?? ""));

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      data={parts}
      numColumns={2}
      keyExtractor={(p) => String(p.id)}
      columnWrapperStyle={{ gap: spacing[4], paddingHorizontal: spacing[4] }}
      ItemSeparatorComponent={() => <View style={{ height: spacing[4] }} />}
      contentContainerStyle={{ paddingBottom: spacing[10] }}
      ListHeaderComponent={
        <View>
          <View style={styles.hero}>
            {backdrop ? <Image source={{ uri: backdrop }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
            <LinearGradient colors={["rgba(4,4,5,0.5)", colors.background]} style={StyleSheet.absoluteFill} />
            <View style={styles.heroContent}>
              <BackLink label="Discover" />
              <ThemedText variant="display" style={{ fontSize: 28, marginTop: spacing[2] }}>
                {collection.name}
              </ThemedText>
              {collection.overview ? (
                <ThemedText variant="muted" numberOfLines={4} style={{ marginTop: spacing[2] }}>
                  {collection.overview}
                </ThemedText>
              ) : null}
              <ThemedText variant="muted" style={{ marginTop: spacing[2] }}>
                {parts.length} movies
              </ThemedText>
            </View>
          </View>
        </View>
      }
      renderItem={({ item, index }) => <MediaCard item={item} kind="movie" index={index} width={cardWidth} />}
    />
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  hero: { minHeight: 220, paddingBottom: spacing[4] },
  heroContent: { paddingTop: spacing[2] },
});
