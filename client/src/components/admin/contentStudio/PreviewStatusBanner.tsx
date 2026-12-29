import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAction } from "convex/react";
import { api } from "../../../../../convex/_generated/api";
import type { Id } from "../../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { cn, formatDateTimeEU, formatTimeEU } from "@/lib/utils";
import {
  Loader2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

// Sticky / inline banner for the last `createDraftPreview` run.
// Backed by `contentDrafts.publishState` (DB field name kept for backward
// compatibility; conceptually this is the draft's "preview creation" state —
// see CONTENT_STUDIO_PUBLISH_TIMEOUT_FIX.md §10).

export type PreviewCreationStage =
  | "metadata"
  | "content"
  | "vocabulary"
  | "tests"
  | "complete";
export type PreviewCreationStatus = "running" | "success" | "failed";

export interface PreviewCreationStateShape {
  status: PreviewCreationStatus;
  stage: PreviewCreationStage;
  batchIndex?: number;
  totalBatches?: number;
  startedAt: number;
  updatedAt: number;
  completedAt?: number;
  error?: string;
}

// English fallbacks; translated at render time via
// `admin.contentStudio.previewBanner.stage.<stage>`.
const STAGE_LABEL: Record<PreviewCreationStage, string> = {
  metadata: "Metadata",
  content: "Content",
  vocabulary: "Vocabulary",
  tests: "Tests",
  complete: "Complete",
};

/**
 * Time of day (24h) for today's runs; "DD.MM.YYYY HH:mm" for anything older.
 * A bare "12:44 PM" from a run in July looked like a result from this morning
 * next to a fresh failure (Unit 2, 2026-09-17). Uses the project's EU
 * formatters so the banner matches the rest of the admin UI.
 */
function formatTime(ts: number): string {
  try {
    const d = new Date(ts);
    const now = new Date();
    const sameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
    return sameDay ? formatTimeEU(d) : formatDateTimeEU(d);
  } catch {
    return "";
  }
}

function formatDuration(startMs: number, endMs: number): string {
  const s = Math.max(0, Math.round((endMs - startMs) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}m ${r}s`;
}

export function PreviewStatusBanner({
  draftId,
  previewState,
  className,
}: {
  draftId: string;
  previewState: PreviewCreationStateShape;
  /** Optional layout tweak (e.g. rounded inset in Unit Manager). */
  className?: string;
}) {
  const { t } = useTranslation();
  const createPreviewAction = useAction(api.contentStudio.createDraftPreview);
  const [showDetails, setShowDetails] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const stageLabel = t(
    `admin.contentStudio.previewBanner.stage.${previewState.stage}`,
    STAGE_LABEL[previewState.stage] ?? previewState.stage,
  );
  const hasProgress =
    typeof previewState.batchIndex === "number" &&
    typeof previewState.totalBatches === "number" &&
    previewState.totalBatches > 0;

  const handleRetry = async () => {
    if (retrying) return;
    setRetrying(true);
    try {
      await createPreviewAction({ draftId: draftId as Id<"contentDrafts"> });
    } catch {
      // Action already patches publishState; banner re-renders via useQuery.
    } finally {
      setRetrying(false);
    }
  };

  if (previewState.status === "running") {
    return (
      <div
        className={cn(
          "px-4 py-2.5 border-b bg-[color:var(--blue-soft)] dark:bg-[color:var(--blue-soft)] shrink-0",
          className,
        )}
      >
        <div className="flex items-center gap-2.5 text-sm">
          <Loader2 className="h-4 w-4 animate-spin text-[color:var(--ink)] dark:text-[color:var(--blue)] shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="font-medium text-[color:var(--ink)] dark:text-[color:var(--blue)]">
              {t("admin.contentStudio.previewBanner.creating", { defaultValue: "Creating preview — {{stage}}", stage: stageLabel })}
              {hasProgress && (
                <span className="text-[color:var(--ink)] dark:text-[color:var(--blue)] font-normal">
                  {" "}
                  {t("admin.contentStudio.previewBanner.batch", {
                    defaultValue: "(batch {{i}} / {{total}})",
                    i: (previewState.batchIndex ?? 0) + 1,
                    total: previewState.totalBatches,
                  })}
                </span>
              )}
            </div>
            <div className="text-xs text-[color:var(--ink)] dark:text-[color:var(--blue)]">
              {t("admin.contentStudio.previewBanner.startedAt", {
                defaultValue: "started at {{time}}",
                time: formatTime(previewState.startedAt),
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (previewState.status === "success") {
    const finishedAt = previewState.completedAt ?? previewState.updatedAt;
    return (
      <div
        className={cn(
          "px-4 py-2.5 border-b bg-[color:var(--green-soft)] dark:bg-[color:var(--green-soft)] shrink-0",
          className,
        )}
      >
        <div className="flex items-center gap-2.5 text-sm">
          <CheckCircle2 className="h-4 w-4 text-[color:var(--ink)] dark:text-[color:var(--green)] shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="font-medium text-[color:var(--ink)] dark:text-[color:var(--green)]">
              {t("admin.contentStudio.previewBanner.success", "Preview created successfully")}
            </div>
            <div className="text-xs text-[color:var(--ink)] dark:text-[color:var(--green)]">
              {formatTime(previewState.startedAt)} → {formatTime(finishedAt)}
              {" · "}
              {formatDuration(previewState.startedAt, finishedAt)}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const errText =
    previewState.error ?? t("admin.contentStudio.previewBanner.unknownError", "Unknown preview creation error.");
  return (
    <div
      className={cn(
        "px-4 py-2.5 border-b bg-[color:var(--red-soft)] dark:bg-[color:var(--red-soft)] shrink-0",
        className,
      )}
    >
      <div className="flex items-start gap-2.5 text-sm">
        <AlertCircle className="h-4 w-4 text-[color:var(--ink)] dark:text-[color:var(--red-deep)] shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <div className="font-medium text-[color:var(--ink)] dark:text-[color:var(--red-deep)]">
            {t("admin.contentStudio.previewBanner.failedAtStage", {
              defaultValue: 'Preview creation failed at stage "{{stage}}"',
              stage: stageLabel,
            })}
            {hasProgress && (
              <span className="text-[color:var(--ink)] dark:text-[color:var(--red-deep)] font-normal">
                {" "}
                {t("admin.contentStudio.previewBanner.batch", {
                  defaultValue: "(batch {{i}} / {{total}})",
                  i: (previewState.batchIndex ?? 0) + 1,
                  total: previewState.totalBatches,
                })}
              </span>
            )}
          </div>
          <div className="text-xs text-[color:var(--ink)] dark:text-[color:var(--red-deep)] mt-0.5 break-words">
            {showDetails
              ? errText
              : errText.slice(0, 180) + (errText.length > 180 ? "…" : "")}
          </div>
          <div className="flex items-center gap-2 mt-2">
            <Button
              size="sm"
              variant="outline"
              className="h-7 gap-1"
              onClick={() => void handleRetry()}
              disabled={retrying}
            >
              {retrying ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              {t("admin.contentStudio.previewBanner.retry", "Retry")}
            </Button>
            {errText.length > 180 && (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 gap-1 text-xs"
                onClick={() => setShowDetails((v) => !v)}
              >
                {showDetails ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
                {showDetails
                  ? t("admin.contentStudio.previewBanner.hideDetails", "Hide details")
                  : t("admin.contentStudio.previewBanner.details", "Details")}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
