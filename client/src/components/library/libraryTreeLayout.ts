export const TREE_ROW_GUTTER = 8; // px-2
export const TREE_DEPTH_STEP = 12; // Einrückung pro Ebene, Desktop und Handy
export const TREE_MENU_SIZE = 28;
export const TREE_MENU_SIZE_MOBILE = 44;
export const TREE_COUNT_WIDTH = 25;

export function treeRowPaddingLeft(depth: number): number {
  return TREE_ROW_GUTTER + depth * TREE_DEPTH_STEP;
}

/** Nested rows use the same 12px step on every level, on desktop and mobile. */
export function treeNestedPaddingLeft(depth: number): number {
  return depth * TREE_DEPTH_STEP;
}
