import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  TREE_CHEVRON_SLOT,
  TREE_COUNT_WIDTH,
  TREE_ICON_NAME_GAP,
  TREE_ICON_SIZE,
  TREE_MENU_SIZE,
  TREE_MENU_SIZE_MOBILE,
  treeNestedPaddingLeft,
} from "@/components/library/libraryTreeLayout";

type LibraryTreeRowProps = {
  depth?: number;
  className?: string;
  rowClassName?: string;
  isMobile?: boolean;
  chevron?: ReactNode;
  chevronHidden?: boolean;
  icon?: ReactNode;
  label: ReactNode;
  count?: ReactNode;
  actions?: ReactNode;
  onClick?: () => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDragLeave?: () => void;
  onDrop?: (e: React.DragEvent) => void;
  role?: string;
  "aria-expanded"?: boolean;
};

export function libraryTreeMenuButtonClass(isMobile: boolean): string {
  return cn(
    "shrink-0 text-muted-foreground hover:text-foreground",
    isMobile ? "h-11 w-11" : "h-7 w-7"
  );
}

export function LibraryTreeCount({ children }: { children: ReactNode }) {
  return (
    <span
      className="library-tree-count shrink-0 pr-2 text-right text-sm font-normal tabular-nums text-[color:var(--ink-soft)]"
      style={{ width: TREE_COUNT_WIDTH }}
    >
      {children}
    </span>
  );
}

export function LibraryTreeMenuSlot({
  isMobile,
  children,
}: {
  isMobile: boolean;
  children?: ReactNode;
}) {
  const size = isMobile ? TREE_MENU_SIZE_MOBILE : TREE_MENU_SIZE;
  return (
    <span
      className="flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      {children}
    </span>
  );
}

export function LibraryTreeRow({
  depth = 0,
  className,
  rowClassName,
  isMobile = false,
  chevron,
  chevronHidden = false,
  icon,
  label,
  count,
  actions,
  onClick,
  onDragOver,
  onDragLeave,
  onDrop,
  role,
  "aria-expanded": ariaExpanded,
}: LibraryTreeRowProps) {
  return (
    <div
      {...(role !== undefined ? { role } : {})}
      {...(ariaExpanded !== undefined ? { "aria-expanded": ariaExpanded } : {})}
      className={cn(
        "library-tree-row group mt-0.5 flex h-11 w-full min-w-0 items-center gap-0 rounded-[8px] pr-1 text-sm transition-colors duration-200 ease-out cursor-default select-none md:h-10 md:text-[13px]",
        rowClassName,
        className
      )}
      style={{ paddingLeft: `${treeNestedPaddingLeft(depth)}px` }}
      onClick={onClick}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <span
        className={cn(
          "flex h-11 shrink-0 items-center justify-center md:h-5",
          chevronHidden && "invisible"
        )}
        style={{ width: TREE_CHEVRON_SLOT }}
      >
        {chevron}
      </span>

      {icon ? (
        <span
          className="library-tree-icon flex shrink-0 items-center justify-center"
          style={{ width: TREE_ICON_SIZE, height: TREE_ICON_SIZE }}
        >
          {icon}
        </span>
      ) : null}

      <div
        className="flex min-w-0 flex-1 items-center gap-2 py-0.5 text-left"
        style={{ marginLeft: TREE_ICON_NAME_GAP }}
      >
        {label}
      </div>

      <span className="flex shrink-0">
        <LibraryTreeMenuSlot isMobile={isMobile}>{actions}</LibraryTreeMenuSlot>
      </span>

      <span className="ml-0.5 flex shrink-0">
        {count !== undefined && count !== null ? (
          <LibraryTreeCount>{count}</LibraryTreeCount>
        ) : (
          <LibraryTreeCount>{null}</LibraryTreeCount>
        )}
      </span>
    </div>
  );
}

type LibraryTreeSectionLabelProps = {
  children: ReactNode;
  className?: string;
};

export function LibraryTreeSectionLabel({ children, className }: LibraryTreeSectionLabelProps) {
  return (
    <div className={cn("mt-1 border-t border-[color:var(--line)] px-2 pt-2 pb-1", className)}>
      <p className="text-sm font-semibold uppercase tracking-wider text-[color:var(--ink-soft)]">
        {children}
      </p>
    </div>
  );
}
