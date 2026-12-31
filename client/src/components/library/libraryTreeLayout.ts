export const TREE_ROW_GUTTER = 8; // px-2
export const TREE_DEPTH_STEP = 16; // Einrückung pro Ebene
export const TREE_CHEVRON_SIZE = 20; // w-5
export const TREE_CHEVRON_SIZE_MOBILE = 44; // w-11
export const TREE_ICON_SIZE = 16; // h-4 w-4
export const TREE_ROW_GAP = 2; // gap-0.5
export const TREE_LABEL_INSET = 2; // pl-0.5 am Drive-Namen
export const TREE_DRIVE_MARK_SPACE = 2; // bisherige linke Markierungsbreite, Position bleibt
export const TREE_DRIVE_LABEL_GAP = 8; // gap-2 zwischen Markierungsplatz und Name
export const TREE_MENU_SIZE = 28;
export const TREE_MENU_SIZE_MOBILE = 44;
export const TREE_COUNT_WIDTH = 25;

export function treeRowPaddingLeft(depth: number): number {
  return TREE_ROW_GUTTER + depth * TREE_DEPTH_STEP;
}

/** Start of the drive label: gutter + chevron + gaps + reserved mark space + icon. */
export function treeDriveLabelOffset(isMobile: boolean): number {
  const chevron = isMobile ? TREE_CHEVRON_SIZE_MOBILE : TREE_CHEVRON_SIZE;
  return (
    TREE_ROW_GUTTER +
    chevron +
    TREE_ROW_GAP +
    TREE_LABEL_INSET +
    TREE_DRIVE_MARK_SPACE +
    TREE_DRIVE_LABEL_GAP +
    TREE_ICON_SIZE +
    TREE_DRIVE_LABEL_GAP
  );
}

/** Distance from a folder row start to its name: chevron, icon, and the row gaps around them. */
export function treeFolderNameOffset(isMobile: boolean): number {
  const chevron = isMobile ? TREE_CHEVRON_SIZE_MOBILE : TREE_CHEVRON_SIZE;
  return chevron + TREE_ROW_GAP + TREE_ICON_SIZE + TREE_ROW_GAP;
}

/**
 * Nested rows: depth 0 is the first level under a drive.
 * Each child row starts where its parent name starts.
 * Depth 0 uses the drive name offset; each deeper level adds the folder name offset.
 */
export function treeNestedPaddingLeft(depth: number, isMobile: boolean): number {
  return treeDriveLabelOffset(isMobile) + depth * treeFolderNameOffset(isMobile);
}
