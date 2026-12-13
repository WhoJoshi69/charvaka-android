import { useWindowDimensions } from "react-native";

import { spacing } from "@/constants/theme";

/** Widths at which the layout opens up: tablets in portrait and phones/tablets in landscape. */
export const WIDE_BREAKPOINT = 700;

/** Screen-size facts shared by every layout decision, so phone, tablet and landscape stay consistent. */
export function useLayout() {
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  return {
    width,
    height,
    landscape,
    /** Enough room for side-by-side layouts (tablet, or any device in landscape). */
    wide: width >= WIDE_BREAKPOINT,
  };
}

/**
 * Fits as many columns of at least `minItemWidth` as the screen allows (never fewer than `minColumns`),
 * and returns the exact item width that fills the row. Use `columns` as the FlatList `key` so the list
 * re-lays out on rotation.
 */
export function useGrid({
  minItemWidth,
  gap = spacing[3],
  padding = spacing[4],
  minColumns = 1,
  maxColumns = 12,
  width: override,
}: {
  minItemWidth: number;
  gap?: number;
  padding?: number;
  minColumns?: number;
  maxColumns?: number;
  /** Width of the area the grid sits in, if not the whole window. */
  width?: number;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const width = override ?? windowWidth;
  const inner = width - padding * 2;
  const fit = Math.floor((inner + gap) / (minItemWidth + gap));
  const columns = Math.max(minColumns, Math.min(maxColumns, fit));
  const itemWidth = (inner - gap * (columns - 1)) / columns;
  return { columns, itemWidth, gap, padding };
}

/** Poster grids: 3 across on phones, more on tablets and in landscape. */
export const POSTER_MIN_WIDTH = 110;
