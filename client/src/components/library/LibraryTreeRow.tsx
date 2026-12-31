import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { treeRowPaddingLeft } from "@/components/library/libraryTreeLayout";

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
        "group flex h-11 w-full min-w-0 items-center gap-0.5 rounded-[10px] pr-1 text-sm transition-colors duration-200 ease-out cursor-default select-none md:h-10 md:text-[13px]",
        rowClassName,
        className
      )}
      style={{ paddingLeft: `${treeRowPaddingLeft(depth)}px` }}
      onClick={onClick}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <span
        className={cn(
          "flex shrink-0 items-center justify-center",
          chevronHidden ? "h-11 w-5 md:h-5 md:w-5" : "h-11 w-11 md:h-5 md:w-5",
          chevronHidden && "invisible"
        )}
      >
        {chevron}
      </span>

      {icon ? (
        <span className="shrink-0 flex h-4 w-4 items-center justify-center">{icon}</span>
      ) : null}

      <div className="flex min-w-0 flex-1 items-center gap-2 py-0.5 text-left">{label}</div>

      {count !== undefined && count !== null && (
        <span className="shrink-0 pr-0.5 text-sm tabular-nums text-muted-foreground">
          {count}
        </span>
      )}

      {actions}
    </div>
  );
}

type LibraryTreeSectionLabelProps = {
  children: ReactNode;
  className?: string;
};

export function LibraryTreeSectionLabel({ children, className }: LibraryTreeSectionLabelProps) {
  return (
    <div className={cn("px-2 pt-2 pb-1", className)}>
      <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        {children}
      </p>
    </div>
  );
}
