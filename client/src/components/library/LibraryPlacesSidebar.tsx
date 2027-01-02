import { useMemo, useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight, MoreHorizontal } from "lucide-react";
import { InboxMark, StorageMark } from "@/components/illustrations/appMarks";
import { KnowledgeBaseMark } from "@/components/illustrations/featureMarks";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FolderTree } from "@/components/chatLibrary/FolderTree";
import { StoragePieInline } from "@/components/library/StoragePieIndicator";
import { buildAggregatedItemCounts, nextDefaultFolderName, type LibraryFolder } from "@/lib/libraryTree";
import {
  TREE_CHEVRON_SLOT,
  TREE_ICON_NAME_GAP,
  TREE_ICON_SIZE,
  treeRowPaddingLeft,
} from "@/components/library/libraryTreeLayout";
import {
  LibraryTreeCount,
  LibraryTreeMenuSlot,
  libraryTreeMenuButtonClass,
} from "@/components/library/LibraryTreeRow";
import { useIsMobile } from "@/hooks/useMobile";
import type { LibrarySection } from "@/components/library/UnifiedLibraryExplorer";

type DriveSectionProps = {
  driveId: LibrarySection;
  label: string;
  expanded: boolean;
  isActive: boolean;
  totalCount: number;
  storagePercent?: number | null;
  storageLabel?: string | null;
  onToggleExpand: () => void;
  onActivate: () => void;
  expandLabel: string;
  collapseLabel: string;
  onNewRootFolder?: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
};

function DriveSection({
  driveId,
  label,
  expanded,
  isActive,
  totalCount,
  storagePercent,
  storageLabel,
  onToggleExpand,
  onActivate,
  expandLabel,
  collapseLabel,
  onNewRootFolder,
  icon,
  children,
}: DriveSectionProps) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();

  return (
    <div
      role="treeitem"
      aria-expanded={expanded}
      data-drive={driveId}
      className={cn(
        "w-full min-w-0 overflow-hidden bg-transparent transition-colors duration-200",
        !isActive && "opacity-90"
      )}
    >
      <div
        className={cn(
          "library-drive-row flex h-11 min-w-0 items-center gap-0 rounded-[8px] pr-1 text-sm transition-colors duration-200 select-none md:h-10 md:text-[13px]",
          isActive && "library-tree-row-ancestor"
        )}
        style={{ paddingLeft: `${treeRowPaddingLeft()}px` }}
      >
        <button
          type="button"
          className="flex h-11 shrink-0 items-center justify-center rounded-sm hover:bg-muted/80 md:h-5"
          style={{ width: TREE_CHEVRON_SLOT }}
          onClick={(e) => {
            e.stopPropagation();
            if (expanded) {
              onToggleExpand();
            } else {
              onActivate();
            }
          }}
          aria-label={expanded ? collapseLabel : expandLabel}
        >
          <ChevronRight
            className={cn(
              "h-3.5 w-3.5 text-muted-foreground transition-transform duration-200 ease-out",
              expanded && "rotate-90"
            )}
          />
        </button>

        <button
          type="button"
          className="flex min-h-11 min-w-0 flex-1 items-center gap-0 py-0.5 text-left md:min-h-10"
          onClick={onActivate}
        >
          <span
            className="library-tree-icon flex shrink-0 items-center justify-center"
            style={{ width: TREE_ICON_SIZE, height: TREE_ICON_SIZE }}
          >
            {icon}
          </span>
          <span
            className={cn(
              "shrink-0",
              isActive ? "font-bold text-[color:var(--ink)]" : "text-muted-foreground"
            )}
            style={{ marginLeft: TREE_ICON_NAME_GAP }}
          >
            {label}
          </span>
          {storagePercent !== undefined && storageLabel && (
            <span className="ml-2 hidden min-w-0 flex-1 lg:inline-flex items-center gap-1 text-sm md:text-[13px] text-muted-foreground tabular-nums">
              <StoragePieInline percentUsed={storagePercent ?? null} />
              <span className="min-w-0 truncate" title={storageLabel}>{storageLabel}</span>
            </span>
          )}
        </button>

        <LibraryTreeMenuSlot isMobile={isMobile}>
          {onNewRootFolder ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className={libraryTreeMenuButtonClass(isMobile)}
                  onClick={(e) => e.stopPropagation()}
                  aria-label={t("chatLibrary.folder.new")}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem
                  onClick={(e) => {
                    e.stopPropagation();
                    onNewRootFolder();
                  }}
                >
                  <StorageMark className="h-4 w-4 mr-2" />
                  {t("chatLibrary.folder.new")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </LibraryTreeMenuSlot>

        <span className="ml-0.5 flex shrink-0">
          <LibraryTreeCount>{totalCount}</LibraryTreeCount>
        </span>
      </div>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key={`${driveId}-tree`}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className={cn("overflow-hidden min-w-0", !isActive && "opacity-60")}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

type LibraryPlacesSidebarProps = {
  activeSection: LibrarySection;
  expandedDrives: Record<LibrarySection, boolean>;
  onToggleDrive: (section: LibrarySection) => void;
  onActivateDrive: (section: LibrarySection) => void;
  chatFolders: LibraryFolder[];
  docFolders: LibraryFolder[];
  chatCounts: Record<string, number>;
  docCounts: Record<string, number>;
  selectedChatFolderId: string | "uncategorized";
  selectedDocFolderId: string | "uncategorized";
  onSelectChatFolder: (folderId: string | "uncategorized") => void;
  onSelectDocFolder: (folderId: string | "uncategorized") => void;
  onCreateChatFolder: (name: string, parentId?: string) => Promise<string | null>;
  onCreateDocFolder: (name: string, parentId?: string) => Promise<string | null>;
  onRenameChatFolder: (folderId: string, name: string) => Promise<void>;
  onRenameDocFolder: (folderId: string, name: string) => Promise<void>;
  onDeleteChatFolder: (folderId: string) => Promise<void>;
  onDeleteDocFolder: (folderId: string) => Promise<void>;
  dragOverChatFolderId: string | null;
  dragOverDocFolderId: string | null;
  onDragOverChatFolder: (folderId: string | null) => void;
  onDragOverDocFolder: (folderId: string | null) => void;
  onDropOnChatFolder: (folderId: string | "uncategorized") => void;
  onDropOnDocFolder: (folderId: string | "uncategorized") => void;
  showKnowledgeBase: boolean;
  storagePercent?: number | null;
  storageCompactLabel?: string | null;
  onExportChatFolder?: (folderId: string | "uncategorized") => void;
  exportingChatFolderId?: string | null;
};

export function LibraryPlacesSidebar({
  activeSection,
  expandedDrives,
  onToggleDrive,
  onActivateDrive,
  chatFolders,
  docFolders,
  chatCounts,
  docCounts,
  selectedChatFolderId,
  selectedDocFolderId,
  onSelectChatFolder,
  onSelectDocFolder,
  onCreateChatFolder,
  onCreateDocFolder,
  onRenameChatFolder,
  onRenameDocFolder,
  onDeleteChatFolder,
  onDeleteDocFolder,
  dragOverChatFolderId,
  dragOverDocFolderId,
  onDragOverChatFolder,
  onDragOverDocFolder,
  onDropOnChatFolder,
  onDropOnDocFolder,
  showKnowledgeBase,
  storagePercent,
  storageCompactLabel,
  onExportChatFolder,
  exportingChatFolderId,
}: LibraryPlacesSidebarProps) {
  const { t } = useTranslation();
  const expandLabel = t("chatLibrary.tree.expand");
  const collapseLabel = t("chatLibrary.tree.collapse");
  const [chatForcedRenamingId, setChatForcedRenamingId] = useState<string | null>(null);
  const [docForcedRenamingId, setDocForcedRenamingId] = useState<string | null>(null);

  const handleCreateChatRootFolder = useCallback(async () => {
    onActivateDrive("chats");
    if (!expandedDrives.chats) {
      onToggleDrive("chats");
    }
    const name = nextDefaultFolderName(chatFolders, undefined, {
      main: t("chatLibrary.folder.defaultFolderName"),
      sub: t("chatLibrary.folder.defaultSubfolderName"),
    });
    const newId = await onCreateChatFolder(name);
    if (newId) {
      setChatForcedRenamingId(newId);
    }
  }, [
    chatFolders,
    expandedDrives.chats,
    onActivateDrive,
    onCreateChatFolder,
    onToggleDrive,
    t,
  ]);

  const handleCreateDocRootFolder = useCallback(async () => {
    onActivateDrive("documents");
    if (!expandedDrives.documents) {
      onToggleDrive("documents");
    }
    const name = nextDefaultFolderName(docFolders, undefined, {
      main: t("chatLibrary.folder.defaultFolderName"),
      sub: t("chatLibrary.folder.defaultSubfolderName"),
    });
    const newId = await onCreateDocFolder(name);
    if (newId) {
      setDocForcedRenamingId(newId);
    }
  }, [
    docFolders,
    expandedDrives.documents,
    onActivateDrive,
    onCreateDocFolder,
    onToggleDrive,
    t,
  ]);

  const chatAggregated = useMemo(
    () => buildAggregatedItemCounts(chatFolders, chatCounts),
    [chatFolders, chatCounts]
  );
  const docAggregated = useMemo(
    () => buildAggregatedItemCounts(docFolders, docCounts),
    [docFolders, docCounts]
  );

  const chatTotal = useMemo(() => {
    return Object.values(chatCounts).reduce((sum, n) => sum + n, 0);
  }, [chatCounts]);

  const docTotal = useMemo(() => {
    return Object.values(docCounts).reduce((sum, n) => sum + n, 0);
  }, [docCounts]);

  const chatSectionActive = activeSection === "chats";
  const docSectionActive = activeSection === "documents";

  return (
    <div className="library-places-sidebar flex flex-col min-h-0 h-full">
      <div className="px-2 pt-3 pb-2 shrink-0">
        <p className="text-sm font-semibold uppercase tracking-wider text-[color:var(--ink-soft)]">
          {t("chatLibrary.tree.locations")}
        </p>
      </div>

      <ScrollArea className="flex-1 min-h-0 [&>[data-slot=scroll-area-viewport]]:pr-1.5 [&_[data-slot=scroll-area-viewport]>div]:!block [&_[data-slot=scroll-area-viewport]>div]:!w-full [&_[data-slot=scroll-area-viewport]>div]:!min-w-0 [&_[data-slot=scroll-area-viewport]>div]:!max-w-full">
        <div role="tree" aria-label={t("myLibrary.title")} className="box-border w-full min-w-0 max-w-full space-y-2 pl-0 pr-1.5 pb-3 pt-0.5">
          <DriveSection
            driveId="chats"
            label={t("myLibrary.chatArchive.title")}
            expanded={expandedDrives.chats}
            isActive={chatSectionActive}
            totalCount={chatTotal}
            onToggleExpand={() => onToggleDrive("chats")}
            onActivate={() => onActivateDrive("chats")}
            expandLabel={expandLabel}
            collapseLabel={collapseLabel}
            onNewRootFolder={() => void handleCreateChatRootFolder()}
            icon={<InboxMark className="h-4 w-4" />}
          >
            <FolderTree
              embedded
              compact
              sectionActive={chatSectionActive}
              forcedRenamingFolderId={chatForcedRenamingId}
              folders={chatFolders}
              selectedFolderId={selectedChatFolderId}
              itemCounts={chatAggregated}
              directItemCounts={chatCounts}
              onSelectFolder={onSelectChatFolder}
              onCreateFolder={onCreateChatFolder}
              onRenameFolder={onRenameChatFolder}
              onDeleteFolder={onDeleteChatFolder}
              dragOverFolderId={dragOverChatFolderId}
              onDragOverFolder={onDragOverChatFolder}
              onDropOnFolder={onDropOnChatFolder}
              onExportFolder={onExportChatFolder}
              exportingFolderId={exportingChatFolderId}
              archiveEntry={{
                label: t("chatLibrary.archive.folderName"),
                count: chatCounts.__archived__ ?? 0,
                id: "__archived__",
              }}
            />
          </DriveSection>

          {showKnowledgeBase && (
            <div className="border-t border-[color:var(--line)] pt-2">
              <DriveSection
                driveId="documents"
                label={t("myLibrary.knowledgeBase.title")}
                expanded={expandedDrives.documents}
                isActive={docSectionActive}
                totalCount={docTotal}
                storagePercent={storagePercent}
                storageLabel={storageCompactLabel}
                onToggleExpand={() => onToggleDrive("documents")}
                onActivate={() => onActivateDrive("documents")}
                expandLabel={expandLabel}
                collapseLabel={collapseLabel}
                onNewRootFolder={() => void handleCreateDocRootFolder()}
                icon={<KnowledgeBaseMark className="h-4 w-4" />}
              >
                <FolderTree
                  embedded
                  compact
                  sectionActive={docSectionActive}
                  forcedRenamingFolderId={docForcedRenamingId}
                  folders={docFolders}
                  selectedFolderId={selectedDocFolderId}
                  itemCounts={docAggregated}
                  directItemCounts={docCounts}
                  onSelectFolder={onSelectDocFolder}
                  onCreateFolder={onCreateDocFolder}
                  onRenameFolder={onRenameDocFolder}
                  onDeleteFolder={onDeleteDocFolder}
                  dragOverFolderId={dragOverDocFolderId}
                  onDragOverFolder={onDragOverDocFolder}
                  onDropOnFolder={onDropOnDocFolder}
                />
              </DriveSection>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
