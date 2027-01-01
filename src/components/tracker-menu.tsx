import { useRef, useState } from "react";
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

type MenuTarget = {
  tmdbId: number;
  mediaType?: DbMediaType;
  makeRow: (listName: string) => TrackerRow;
  /** Shown at the top of the sheet so it's clear which title the actions apply to. */
  title?: string;
};

export function TrackerMenu({
  trigger,
  open: openProp,
  onOpenChange,
  ...target
}: MenuTarget & {
  /** Tapping this opens the sheet. Optional when the sheet is opened another way (e.g. long-press). */
  trigger?: React.ReactNode;
  /** Controlled open state, for opening the sheet from outside (long-press on a poster). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = (next: boolean) => {
    if (openProp === undefined) setOpenState(next);
    onOpenChange?.(next);
  };
  // Every poster has a menu but few are ever opened, so the sheet (which follows every tracker
  // change) only exists once it has been. It then stays, to finish its closing animation and save.
  const [used, setUsed] = useState(false);
  if (open && !used) setUsed(true);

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
      {used ? <TrackerSheet {...target} open={open} setOpen={setOpen} /> : null}
    </>
  );
}

function TrackerSheet({
  tmdbId,
  mediaType,
  makeRow,
  title,
  open,
  setOpen,
}: MenuTarget & { open: boolean; setOpen: (open: boolean) => void }) {
  const [newListOpen, setNewListOpen] = useState(false);
  const [name, setName] = useState("");
  const { status, lists } = useTracker();
  const { add, remove, createList } = useTrackerActions();
  const s = status(tmdbId, mediaType);

  // The sheet closes and the toast shows on tap. The change itself (an optimistic cache update that
  // re-renders every card, then the background save) is applied once the slide-out has finished, so
  // that work can't freeze the sheet half-way. A failed save is rolled back with an error toast.
  const pending = useRef<(() => void) | null>(null);
  const runPending = () => {
    const fn = pending.current;
    pending.current = null;
    fn?.();
  };
  const toggle = (listName: string, active: boolean) => {
    const hide = listName === HIDDEN;
    const onError = (e: unknown) => toast.error(e instanceof Error ? e.message : "Couldn't save that change");
    const row = active ? null : makeRow(listName);
    pending.current = () =>
      row ? add.mutate(row, { onError }) : remove.mutate({ listName, tmdbId, mediaType }, { onError });
    haptics.success();
    toast.success(
      active ? (hide ? "Unhidden" : `Removed from ${listName}`) : hide ? "Hidden — it won't show up in your feeds" : `Added to ${listName}`,
    );
    if (open) setOpen(false);
    // Normally the sheet's onClosed runs it; this is a backstop (runPending only runs once), and the
    // path for the "New list" dialog, where the sheet is already closed.
    setTimeout(runPending, open ? 450 : 250);
  };

  const submitNewList = async () => {
    const clean = name.trim();
    if (!clean) return;
    setName("");
    setNewListOpen(false);
    toggle(clean, false);
    await createList(clean);
  };

  return (
    <>
      <ActionSheet open={open} onOpenChange={setOpen} onClosed={runPending}>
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
          <Plus size={18} color={colors.foreground} />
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
