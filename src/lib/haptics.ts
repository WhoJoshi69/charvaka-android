import * as Haptics from "expo-haptics";

// Small, fire-and-forget haptic cues. Failures (e.g. no vibrator) are ignored.
export const haptics = {
  /** Switching tabs, segments or toggling a selection. */
  select: () => Haptics.selectionAsync().catch(() => {}),
  /** Ordinary button taps. */
  tap: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}),
  /** Long-press that opens a menu or starts selection. */
  press: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}),
  /** A save that succeeded (marked watched, added to list). */
  success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
};
