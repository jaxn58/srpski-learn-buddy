/** Drive rows (Chat Library, Knowledge Base) start at the row edge. */
export const TREE_DRIVE_PADDING = 0;
/** One indent step: child icon and child name sit 16px right of the parent. */
export const TREE_DEPTH_STEP = 16;
/** Chevron slot is the glyph width. The arrow stays fully inside the row. */
export const TREE_CHEVRON_SLOT = 14;
export const TREE_ICON_SIZE = 16;
export const TREE_ICON_NAME_GAP = 7;
export const TREE_MENU_SIZE = 28;
export const TREE_MENU_SIZE_MOBILE = 44;
export const TREE_COUNT_WIDTH = 25;

export function treeRowPaddingLeft(): number {
  return TREE_DRIVE_PADDING;
}

/**
 * Folder depth 0 is the first child level under Chat Library.
 * Each deeper level adds the same 16px step, on desktop and mobile.
 */
export function treeNestedPaddingLeft(depth: number): number {
  return (depth + 1) * TREE_DEPTH_STEP;
}
