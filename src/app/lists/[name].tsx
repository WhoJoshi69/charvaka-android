import { useMemo, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { Pencil, Trash2 } from "lucide-react-native";

import { BackLink } from "@/components/detail-parts";
import { RandomPickButton } from "@/components/random-pick-button";
import { TrackerGrid } from "@/components/tracker-grid";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ThemedText } from "@/components/ui/themed-text";
import { spacing } from "@/constants/theme";
import { toast } from "@/lib/toast";
import { useTracker, useTrackerActions } from "@/lib/tracker";

export default function ListDetail() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const router = useRouter();
  const { rows, isLoading } = useTracker();
  const { deleteList, renameList } = useTrackerActions();
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState(name);
  const [tab, setTab] = useState<"movies" | "shows">("movies");

  const { movies, shows } = useMemo(() => {
    const mine = rows.filter((r) => r.listName === name);
    return { mine, movies: mine.filter((r) => r.mediaType === "movie"), shows: mine.filter((r) => r.mediaType !== "movie") };
  }, [rows, name]);

  const confirmDelete = () => {
    Alert.alert(`Delete "${name}"?`, "All entries in this list will be removed.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete list",
        style: "destructive",
        onPress: async () => {
          await deleteList.mutateAsync(name);
          toast.success(`Deleted "${name}"`);
          router.replace("/library");
        },
      },
    ]);
  };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: spacing[10] }}>
      <BackLink label="All lists" />

      <View style={styles.header}>
        <View>
          <ThemedText variant="eyebrow">List</ThemedText>
          <ThemedText variant="display" style={{ fontSize: 30, textTransform: "capitalize" }}>
            {name}
          </ThemedText>
          <ThemedText variant="muted">
            {movies.length} movies · {shows.length} TV entries
          </ThemedText>
        </View>
        <View style={styles.actionsRow}>
          <RandomPickButton rows={rows.filter((r) => r.listName === name)} />
          <Button variant="secondary" size="icon" onPress={() => setRenaming(true)}>
            <Pencil size={16} color="#f5f5f6" />
          </Button>
          <Button variant="secondary" size="icon" onPress={confirmDelete}>
            <Trash2 size={16} color="#f5f5f6" />
          </Button>
        </View>
      </View>

      <View style={styles.tabsWrap}>
        <SegmentedTabs
          value={tab}
          onChange={setTab}
          options={[
            { value: "movies", label: `Movies (${movies.length})` },
            { value: "shows", label: `TV shows (${shows.length})` },
          ]}
        />
      </View>

      {!isLoading && (
        <TrackerGrid
          rows={tab === "movies" ? movies : shows}
          listName={name}
          empty={tab === "movies" ? "No movies in this list yet." : "No TV shows in this list yet."}
        />
      )}

      <Dialog open={renaming} onOpenChange={setRenaming}>
        <DialogContent>
          <DialogHeader>
            <ThemedText variant="display" style={{ fontSize: 20 }}>
              Rename list
            </ThemedText>
          </DialogHeader>
          <Input value={newName} onChangeText={setNewName} autoFocus />
          <DialogFooter>
            <Button variant="ghost" onPress={() => setRenaming(false)}>
              Cancel
            </Button>
            <Button
              rounded
              disabled={!newName.trim() || newName.trim() === name}
              onPress={async () => {
                const to = newName.trim();
                await renameList.mutateAsync({ from: name, to });
                setRenaming(false);
                toast.success(`Renamed to "${to}"`);
                router.replace(`/lists/${to}`);
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    paddingHorizontal: spacing[4],
    marginTop: spacing[2],
    marginBottom: spacing[5],
    gap: spacing[3],
  },
  actionsRow: { flexDirection: "row", gap: spacing[2] },
  tabsWrap: { paddingHorizontal: spacing[4], marginBottom: spacing[4] },
});
