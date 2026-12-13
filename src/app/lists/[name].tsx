import { useMemo, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Alert, StyleSheet, View } from "react-native";
import { Pencil, Trash2 } from "lucide-react-native";

import { RandomPickButton } from "@/components/random-pick-button";
import { TrackerGrid } from "@/components/tracker-grid";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, spacing } from "@/constants/theme";
import { toast } from "@/lib/toast";
import { HIDDEN, useTracker, useTrackerActions } from "@/lib/tracker";

export default function ListDetail() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const router = useRouter();
  const { rows, isLoading } = useTracker();
  const { deleteList, renameList } = useTrackerActions();
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState(name);
  const [tab, setTab] = useState<"movies" | "shows">("movies");
  const isHidden = name === HIDDEN;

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
        onPress: () => {
          deleteList.mutate(name, { onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't save that change") });
          toast.success(`Deleted "${name}"`);
          router.replace("/library");
        },
      },
    ]);
  };

  const header = (
    <View>
      <View style={styles.header}>
        <View>
          <ThemedText variant="eyebrow">{isHidden ? "Not interested" : "List"}</ThemedText>
          <ThemedText style={{ fontSize: 30, fontFamily: "Roboto_700Bold", textTransform: "capitalize" }}>
            {isHidden ? "Hidden titles" : name}
          </ThemedText>
          <ThemedText variant="muted">
            {movies.length} movies · {shows.length} TV entries
          </ThemedText>
        </View>
        {isHidden ? null : (
        <View style={styles.actionsRow}>
          <RandomPickButton rows={rows.filter((r) => r.listName === name)} />
          <Button variant="secondary" size="icon" onPress={() => setRenaming(true)}>
            <Pencil size={18} color={colors.foreground} />
          </Button>
          <Button variant="secondary" size="icon" onPress={confirmDelete}>
            <Trash2 size={18} color={colors.foreground} />
          </Button>
        </View>
        )}
      </View>

      {isHidden ? (
        <ThemedText variant="muted" style={{ paddingHorizontal: spacing[4], marginTop: -spacing[2], marginBottom: spacing[4] }}>
          These are kept out of your home feeds. Tap the bin on a poster to unhide it.
        </ThemedText>
      ) : null}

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
    </View>
  );

  return (
    // The grid is the only scroller (the header scrolls inside it), so long lists stay virtualised.
    <View style={{ flex: 1 }}>
      {isLoading ? (
        header
      ) : (
        <TrackerGrid
          rows={tab === "movies" ? movies : shows}
          listName={name}
          header={header}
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
              onPress={() => {
                const to = newName.trim();
                renameList.mutate({ from: name, to }, { onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't save that change") });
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
    </View>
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
