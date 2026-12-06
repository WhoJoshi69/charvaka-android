import { useRef, useState } from "react";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Image } from "expo-image";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, radius, spacing } from "@/constants/theme";
import { getMovie, getTv, IMG, titleOf, yearOf } from "@/lib/tmdb";
import type { TrackerRow } from "@/lib/tracker";

const SPIN_DURATION_MS = 1200;

function useRowDetail(row: TrackerRow | null) {
  const isMovie = row?.mediaType === "movie";
  const id = row ? (row.mediaType === "episode" ? (row.tmdbShowId ?? row.tmdbId) : row.tmdbId) : 0;
  return useQuery({
    queryKey: ["detail", isMovie ? "movie" : "tv", id],
    queryFn: () => (isMovie ? getMovie(id) : getTv(id)),
    enabled: !!row,
    staleTime: Infinity,
    retry: 1,
  });
}

export function RandomPickButton({ rows }: { rows: TrackerRow[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState<TrackerRow | null>(null);
  const [spinning, setSpinning] = useState(false);
  const { data } = useRowDetail(pick);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const spin = () => {
    if (!rows.length) return;
    clearTimeout(timerRef.current);
    const row = rows[Math.floor(Math.random() * rows.length)];
    setSpinning(true);
    setPick(row);
    setOpen(true);
    timerRef.current = setTimeout(() => setSpinning(false), SPIN_DURATION_MS);
  };

  const kind = pick?.mediaType === "movie" ? "movie" : "tv";
  const poster = data ? IMG(data.poster_path, "w500") : null;

  const goToDetail = () => {
    if (!data) return;
    setOpen(false);
    router.push(kind === "movie" ? `/movie/${data.id}` : `/tv/${data.id}`);
  };

  return (
    <>
      <Button variant="secondary" rounded onPress={spin} disabled={!rows.length}>
        🎲 Random
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent style={{ alignItems: "center" }}>
          {spinning || !data || !poster ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : (
            <>
              <Image
                source={{ uri: poster }}
                style={styles.poster}
                contentFit="cover"
                onTouchEnd={goToDetail}
              />
              <View style={{ alignItems: "center", marginTop: spacing[3] }}>
                <ThemedText onPress={goToDetail} style={{ fontSize: 16, fontFamily: "Roboto_600SemiBold" }}>
                  {titleOf(data)}
                </ThemedText>
                <ThemedText variant="muted" style={{ marginTop: 2 }}>
                  {yearOf(data) ?? "TBA"} · {kind === "movie" ? "Movie" : "TV"}
                </ThemedText>
              </View>
              <Button variant="secondary" rounded onPress={spin} style={{ marginTop: spacing[4] }}>
                🎲 Spin again
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

const styles = StyleSheet.create({
  loadingBox: {
    height: 240,
    width: "100%",
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  poster: {
    width: 200,
    height: 300,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
  },
});
