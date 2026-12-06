import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Bookmark, Check, ListPlus, Loader2, Menu as MenuIcon, Plus, Eye, EyeOff, ThumbsDown } from "lucide-react-native";

import { ActionSheet, ActionSheetItem } from "@/components/ui/action-sheet";
import { Dialog, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { haptics } from "@/lib/haptics";
import { toast } from "@/lib/toast";
import {
  DISLIKED_TRAILER,
  HIDDEN,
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
  if (status.dislikedTrailer) chips.push({ Icon: ThumbsDown, tone: colors.destructive });
  if (status.lists.length) chips.push({ Icon: MenuIcon, tone: colors.teal });
  if (status.hidden) chips.push({ Icon: EyeOff, tone: colors.mutedForeground });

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
  title,
  open: openProp,
  onOpenChange,
}: {
  tmdbId: number;
  mediaType?: DbMediaType;
  makeRow: (listName: string) => TrackerRow;
  /** Tapping this opens the sheet. Optional when the sheet is opened another way (e.g. long-press). */
  trigger?: React.ReactNode;
  /** Shown at the top of the sheet so it's clear which title the actions apply to. */
  title?: string;
  /** Controlled open state, for opening the sheet from outside (long-press on a poster). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const { status, lists } = useTracker();
  const { add, remove, createList } = useTrackerActions();
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = (next: boolean) => {
    if (openProp === undefined) setOpenState(next);
    onOpenChange?.(next);
  };
  const [newListOpen, setNewListOpen] = useState(false);
  const [name, setName] = useState("");
  const s = status(tmdbId, mediaType);
  const busy = add.isPending || remove.isPending;

  const toggle = async (listName: string, active: boolean) => {
    const hide = listName === HIDDEN;
    try {
      if (active) {
        await remove.mutateAsync({ listName, tmdbId, mediaType });
        toast.success(hide ? "Unhidden" : `Removed from ${listName}`);
      } else {
        await add.mutateAsync(makeRow(listName));
        haptics.success();
        toast.success(hide ? "Hidden — it won't show up in your feeds" : `Added to ${listName}`);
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
      {trigger ? (
        <View
          onTouchEnd={() => {
            haptics.tap();
            setOpen(true);
          }}
        >
          {trigger}
        </View>
      ) : null}

      <ActionSheet open={open} onOpenChange={setOpen}>
        {title ? (
          <View style={styles.sheetTitle}>
            <ThemedText numberOfLines={1} style={styles.sheetTitleText}>
              {title}
            </ThemedText>
          </View>
        ) : null}
        <ActionSheetItem onPress={() => toggle(WATCHED, s.watched)}>
          {s.watched ? <Check size={18} color={colors.chart4} /> : <Eye size={18} color={colors.foreground} />}
          <ThemedText>{s.watched ? "Remove from history" : "Mark as watched"}</ThemedText>
        </ActionSheetItem>
        <ActionSheetItem onPress={() => toggle(WATCHLIST, s.watchlist)}>
          <Bookmark size={18} color={s.watchlist ? colors.primary : colors.foreground} />
          <ThemedText>{s.watchlist ? "Remove from watchlist" : "Add to watchlist"}</ThemedText>
        </ActionSheetItem>
        <ActionSheetItem onPress={() => toggle(DISLIKED_TRAILER, s.dislikedTrailer)}>
          <ThumbsDown
            size={18}
            color={s.dislikedTrailer ? colors.destructive : colors.foreground}
            fill={s.dislikedTrailer ? colors.destructive : "transparent"}
          />
          <ThemedText>{s.dislikedTrailer ? "Remove from didn't like the trailer" : "Didn't like the trailer"}</ThemedText>
        </ActionSheetItem>
        <ActionSheetItem onPress={() => toggle(HIDDEN, s.hidden)}>
          {s.hidden ? <Eye size={18} color={colors.foreground} /> : <EyeOff size={18} color={colors.foreground} />}
          <ThemedText>{s.hidden ? "Unhide" : "Hide this title"}</ThemedText>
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
  sheetTitle: {
    paddingHorizontal: spacing[5],
    paddingBottom: spacing[3],
    marginBottom: spacing[1],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  sheetTitleText: { fontFamily: fonts.sansBold, fontSize: 18 },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: spacing[2] },
  sectionLabel: { paddingHorizontal: spacing[5], paddingBottom: spacing[1] },
});
