import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Bookmark, Check, ListPlus, Loader2, Menu as MenuIcon, Plus, Eye } from "lucide-react-native";

import { ActionSheet, ActionSheetItem } from "@/components/ui/action-sheet";
import { Dialog, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, radius, spacing } from "@/constants/theme";
import { toast } from "@/lib/toast";
import {
  WATCHED,
  WATCHLIST,
  useTracker,
  useTrackerActions,
  type DbMediaType,
  type ItemStatus,
  type TrackerRow,
} from "@/lib/tracker";

export function StatusBadges({
  status,
  size = "md",
}: {
  status: ItemStatus;
  size?: "sm" | "md";
}) {
  const chips: { Icon: typeof Check; tone: string }[] = [];
  if (status.watched) chips.push({ Icon: Check, tone: colors.chart4 });
  if (status.watchlist) chips.push({ Icon: Bookmark, tone: colors.primary });
  if (status.lists.length) chips.push({ Icon: MenuIcon, tone: colors.teal });

  if (!chips.length) return null;
  const box = size === "sm" ? 20 : 24;
  const iconSize = size === "sm" ? 12 : 14;

  return (
    <View style={styles.badgeRow}>
      {chips.map(({ Icon, tone }, i) => (
        <View key={i} style={[styles.badge, { width: box, height: box, backgroundColor: tone }]}>
          <Icon size={iconSize} color={colors.background} strokeWidth={3} />
        </View>
      ))}
    </View>
  );
}

export function TrackerMenu({
  tmdbId,
  mediaType,
  makeRow,
  trigger,
}: {
  tmdbId: number;
  mediaType?: DbMediaType;
  makeRow: (listName: string) => TrackerRow;
  trigger: React.ReactNode;
}) {
  const { status, lists } = useTracker();
  const { add, remove, createList } = useTrackerActions();
  const [open, setOpen] = useState(false);
  const [newListOpen, setNewListOpen] = useState(false);
  const [name, setName] = useState("");
  const s = status(tmdbId, mediaType);
  const busy = add.isPending || remove.isPending;

  const toggle = async (listName: string, active: boolean) => {
    try {
      if (active) {
        await remove.mutateAsync({ listName, tmdbId, mediaType });
        toast.success(`Removed from ${listName}`);
      } else {
        await add.mutateAsync(makeRow(listName));
        toast.success(`Added to ${listName}`);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    }
    setOpen(false);
  };

  const submitNewList = async () => {
    const clean = name.trim();
    if (!clean) return;
    await createList(clean);
    setName("");
    setNewListOpen(false);
    await toggle(clean, false);
  };

  return (
    <>
      <View onTouchEnd={() => setOpen(true)}>{trigger}</View>

      <ActionSheet open={open} onOpenChange={setOpen}>
        <ActionSheetItem onPress={() => toggle(WATCHED, s.watched)}>
          {s.watched ? <Check size={18} color={colors.chart4} /> : <Eye size={18} color={colors.foreground} />}
          <ThemedText>{s.watched ? "Remove from history" : "Mark as watched"}</ThemedText>
        </ActionSheetItem>
        <ActionSheetItem onPress={() => toggle(WATCHLIST, s.watchlist)}>
          <Bookmark size={18} color={s.watchlist ? colors.primary : colors.foreground} />
          <ThemedText>{s.watchlist ? "Remove from watchlist" : "Add to watchlist"}</ThemedText>
        </ActionSheetItem>

        <View style={styles.separator} />
        <View style={styles.sectionLabel}>
          <ThemedText variant="label">Your lists</ThemedText>
        </View>
        {lists.length === 0 ? (
          <View style={{ paddingHorizontal: spacing[5], paddingVertical: spacing[2] }}>
            <ThemedText variant="muted">No lists yet</ThemedText>
          </View>
        ) : (
          lists.map((l) => {
            const active = s.lists.includes(l.name);
            return (
              <ActionSheetItem key={l.name} onPress={() => toggle(l.name, active)}>
                {active ? <Check size={18} color={colors.teal} /> : <ListPlus size={18} color={colors.foreground} />}
                <ThemedText style={{ textTransform: "capitalize" }}>{l.name}</ThemedText>
              </ActionSheetItem>
            );
          })
        )}

        <View style={styles.separator} />
        <ActionSheetItem
          onPress={() => {
            setOpen(false);
            setNewListOpen(true);
          }}
        >
          {busy ? <Loader2 size={18} color={colors.foreground} /> : <Plus size={18} color={colors.foreground} />}
          <ThemedText>New list…</ThemedText>
        </ActionSheetItem>
      </ActionSheet>

      <Dialog open={newListOpen} onOpenChange={setNewListOpen}>
        <DialogContent>
          <DialogHeader>
            <ThemedText variant="display" style={{ fontSize: 20 }}>
              Create a list
            </ThemedText>
          </DialogHeader>
          <Input
            autoFocus
            placeholder="e.g. hollywood, thriller, rewatch"
            value={name}
            onChangeText={setName}
            onSubmitEditing={submitNewList}
          />
          <DialogFooter>
            <Button variant="ghost" onPress={() => setNewListOpen(false)}>
              Cancel
            </Button>
            <Button rounded onPress={submitNewList} disabled={!name.trim()}>
              Create & add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

const styles = StyleSheet.create({
  badgeRow: { flexDirection: "row", alignItems: "center", gap: spacing[1] },
  badge: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.full,
  },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: spacing[2] },
  sectionLabel: { paddingHorizontal: spacing[5], paddingBottom: spacing[1] },
});
