/**
 * ArtifactsPanel — Markdown / Rendered / JSON / Diff views of a Draft's
 * current Snapshot.
 *
 * Nomenclature reminder (see convex/contentStudio/_briefVersions.ts for the
 * full definitions): a Draft is the foundation of a unit's work and is never
 * the same thing as its Markdown. Markdown is the AI-generated artifact that
 * results from the Draft's Brief going through the Creator or Section-Revise,
 * held on a Snapshot. The "Rendered" tab below shows that Markdown and lets
 * the human either Adopt a revised section INTO the Brief, or Refuse it
 * (revert the Markdown one step) — neither action ever turns Markdown into
 * the Draft itself.
 */
import { MarkdownContent } from "@/components/MarkdownContent";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { CheckCircle2, Eye, Loader2, PlusCircle, Undo2 } from "lucide-react";
import { SparklesMark, WarningMark } from "@/components/illustrations/appMarks";
import { countOpenFindings, isLectorStale, lastFailedRunAfterSnapshot, reviewSeverity } from "./utils/draftReviewState";
import { useAiRunStageLabel } from "./AiRunMeta";
import { toast } from "sonner";
import type { SectionId } from "./types";
import { useSectionLabel } from "./utils/sectionLabel";
import { splitMarkdownIntoSections } from "./utils/sectionSplit";

export interface CuratedSectionInfo {
  section: SectionId;
  adoptedAt: number;
}

/**
 * A Section-Revise that has not yet been adopted into the Brief. Rendered in
 * the "Rendered" tab as a visual cue (accent border + Adopt-button
 * highlight) so the human reviewer clicks the correct section's Adopt-into-
 * Brief button (and not a neighboring one).
 *
 * Nomenclature reminder: this is Markdown-level state on the Draft's current
 * Snapshot, not the Draft itself and not the Brief. Adopting copies it INTO
 * the Brief (contentDrafts.curatedSections); refusing reverts the Markdown
 * one step and never touches the Brief.
 */
export interface PendingSectionRevisionInfo {
  section: SectionId;
  instruction: string;
  at: number;
}

export interface ArtifactsPanelProps {
  selected: any;
  selectedDraftId: string | null;
  isBusy: boolean;
  creatingPreview: boolean;
  markdownText: string;
  setMarkdownText: (v: string) => void;
  markdownDirty: boolean;
  restoreMarkdownText: string;
  setRestoreMarkdownText: (v: string) => void;
  setRestoreMarkdownUpdatedAt: (v: number | null) => void;
  restoreMarkdownUpdatedAt: number | null;
  markdownLocalStorageKey: string;
  unitPackageJson: string;
  setUnitPackageJson: (v: string) => void;
  preview: { ok: true; pkg: any } | { ok: false; error: string };
  draftSnapshots: any[] | undefined;
  diffLeftSnapshotId: string;
  setDiffLeftSnapshotId: (v: string) => void;
  diffRightSnapshotId: string;
  setDiffRightSnapshotId: (v: string) => void;
  diffRows: Array<{
    left: { op: "equal" | "del"; line: string } | null;
    right: { op: "equal" | "add"; line: string } | null;
  }>;
  onSaveMarkdown: () => void;
  onCreatePreview: () => void;
  onCopyMarkdown: () => void;
  onDownloadMarkdown: () => void;
  onLoadMarkdownFromSnapshot: () => void;
  onLoadFromSnapshot: () => void;
  onSaveJson: () => void;
  t: (key: string, params?: any) => string;
  /** Sections already adopted into the Brief (contentDrafts.curatedSections). */
  curatedSections?: CuratedSectionInfo[];
  /** True while the bulk adoption is running (spinner state). */
  adoptingChanges?: boolean;
  /**
   * Adopt ALL pending (revised-but-not-yet-adopted) sections into the Brief
   * in one step (creates a single new Brief Version). There is deliberately
   * no per-section adopt — the human only ever revises one section at a time,
   * and unchanged sections must not be "adopted".
   */
  onAdoptChanges?: () => void;
  /**
   * Section-Revises performed since the section's last adoption (or since
   * ever, if never adopted). Drives the visual highlight in the Rendered-tab
   * that tells the human which section(s) they revised, and gates the global
   * "Adopt changes into Brief" button.
   */
  pendingSectionRevisions?: PendingSectionRevisionInfo[];
  /**
   * True when a Preview has been created for the *current* snapshot. Adoption
   * is gated behind this: the human must review a preview of the current state
   * before a section can be adopted into the Brief.
   */
  previewCurrent?: boolean;
  /**
   * Refuse a single pending Section-Revise: reverts that section's Markdown
   * to the version it had immediately before the revise (one step back —
   * never the whole revision history of the section). The Brief is never
   * modified by this. Per-section (unlike the bulk Adopt), since refusing
   * one revised section says nothing about the others.
   */
  onRefuseChanges?: (section: SectionId) => void;
  /** Section currently being reverted (spinner / disabled state). */
  refusingSection?: SectionId | null;
}

export function ArtifactsPanel({
  selected,
  selectedDraftId,
  isBusy,
  creatingPreview,
  markdownText,
  setMarkdownText,
  markdownDirty,
  restoreMarkdownText,
  setRestoreMarkdownText,
  setRestoreMarkdownUpdatedAt,
  restoreMarkdownUpdatedAt,
  markdownLocalStorageKey,
  unitPackageJson,
  setUnitPackageJson: _setUnitPackageJson,
  preview,
  draftSnapshots,
  diffLeftSnapshotId,
  setDiffLeftSnapshotId,
  diffRightSnapshotId,
  setDiffRightSnapshotId,
  diffRows,
  onSaveMarkdown,
  onCreatePreview,
  onCopyMarkdown,
  onDownloadMarkdown,
  onLoadMarkdownFromSnapshot,
  onLoadFromSnapshot,
  onSaveJson,
  t,
  curatedSections,
  adoptingChanges,
  onAdoptChanges,
  previewCurrent,
  pendingSectionRevisions,
  onRefuseChanges,
  refusingSection,
}: ArtifactsPanelProps) {
  void _setUnitPackageJson;
  const sectionLabel = useSectionLabel();
  const stageLabel = useAiRunStageLabel();

  // Signal on the preview button: amber for unfinished quality steps, red for
  // a reported defect. The button stays clickable either way.
  const findings = (selected as any)?.findings ?? [];
  const draft = (selected as any)?.draft;
  const failedRun = lastFailedRunAfterSnapshot((selected as any)?.aiRuns, (selected as any)?.snapshot);
  const reviewState = reviewSeverity(draft, findings, {
    runs: (selected as any)?.aiRuns,
    snapshot: (selected as any)?.snapshot,
  });
  const openFindings = countOpenFindings(findings);
  const reviewHint = (() => {
    const status = String(draft?.status ?? "");
    if (failedRun) {
      const head = t("admin.contentStudio.artifacts.hintLastRunFailed", {
        defaultValue: "The last AI run ({{stage}}) failed. The content shown is the previous state, not the result of that run.",
        stage: stageLabel(failedRun.stage),
      });
      // The reason belongs next to the button, not only in the inspector.
      const reason = failedRun.error.length > 260 ? `${failedRun.error.slice(0, 260)}…` : failedRun.error;
      return reason ? `${head} ${t("admin.contentStudio.artifacts.hintReason", "Reason:")} ${reason}` : head;
    }
    if (status === "qc_failed") return t("admin.contentStudio.artifacts.hintValidatorFailed", "The validator reported errors. Fix them and run the validator again before creating a preview.");
    if (status === "audit_failed") return t("admin.contentStudio.artifacts.hintLectorBlocked", "The Lector found language errors. Use \"Fix findings\", then run the Lector again.");
    if (openFindings > 0 && isLectorStale(draft, findings)) {
      return t("admin.contentStudio.artifacts.hintFindingsAndStale", {
        defaultValue: "{{n}} open finding(s), and the content changed after the last Lector run. Fix or dismiss them, then run the Lector again.",
        n: openFindings,
      });
    }
    if (openFindings > 0) {
      return t("admin.contentStudio.artifacts.hintOpenFindings", {
        defaultValue: "{{n}} open finding(s). Fix or dismiss them before creating a preview.",
        n: openFindings,
      });
    }
    if (isLectorStale(draft, findings)) return t("admin.contentStudio.artifacts.hintLectorStale", "The content changed after the last Lector run. Run the Lector again before creating a preview.");
    return "";
  })();

  const curatedBySection = new Map<SectionId, CuratedSectionInfo>(
    (curatedSections ?? []).map((c) => [c.section, c])
  );
  const pendingBySection = new Map<SectionId, PendingSectionRevisionInfo>(
    (pendingSectionRevisions ?? []).map((p) => [p.section, p]),
  );
  const renderedSections = markdownText.trim() ? splitMarkdownIntoSections(markdownText) : [];
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle>{t("admin.contentStudio.artifacts.title", "Artifacts")}</CardTitle>
          {(selected as any)?.snapshot?.createdAt ? (
            <span className="text-xs text-muted-foreground">
              {new Date((selected as any).snapshot.createdAt).toLocaleString()}
            </span>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <Tabs defaultValue="markdown" className="w-full">
          <TabsList className="w-full grid grid-cols-4">
            <TabsTrigger value="markdown">{t("admin.contentStudio.artifacts.tabMarkdown", "Markdown")}</TabsTrigger>
            <TabsTrigger value="rendered">{t("admin.contentStudio.artifacts.tabRendered", "Rendered")}</TabsTrigger>
            <TabsTrigger value="json">{t("admin.contentStudio.artifacts.tabJson", "JSON")}</TabsTrigger>
            <TabsTrigger value="diff">{t("admin.contentStudio.artifacts.tabDiff", "Diff")}</TabsTrigger>
          </TabsList>

          <TabsContent value="markdown" className="mt-4 space-y-3">
            {markdownDirty && selectedDraftId && (
              <div className="rounded border border-[color:var(--line-soft)] bg-[color:var(--gold-soft)] px-3 py-2 text-xs text-[color:var(--ink)]">
                {t("admin.contentStudio.artifacts.unsavedHintPrefix", "Unsaved changes — click")}{" "}
                <strong>{t("admin.contentStudio.artifacts.saveMarkdown", "Save markdown")}</strong>{" "}
                {t("admin.contentStudio.artifacts.unsavedHintMiddle", "or use")}{" "}
                <strong>{t("admin.contentStudio.artifacts.saveAndCreatePreview", "Save & create preview")}</strong>{" "}
                {t("admin.contentStudio.artifacts.unsavedHintSuffix", "to include your edits in the preview.")}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                onClick={onSaveMarkdown}
                disabled={isBusy || !selectedDraftId || !markdownText.trim()}
                className={markdownDirty ? "border-[color:var(--line-soft)] ring-1 ring-[color:var(--line-soft)]" : ""}
              >
                {t("admin.contentStudio.artifacts.saveMarkdown", "Save markdown")}{markdownDirty ? " *" : ""}
              </Button>
              <Button
                size="sm"
                variant={reviewState === "clean" ? "default" : "outline"}
                onClick={onCreatePreview}
                disabled={isBusy || !selectedDraftId || !markdownText.trim()}
                className={cn(
                  reviewState === "attention" && "border-[color:var(--line-soft)] ring-1 ring-[color:var(--line-soft)] text-[color:var(--ink)] dark:text-[color:var(--gold-deep)]",
                  reviewState === "failed" && "border-destructive ring-1 ring-destructive text-destructive",
                )}
              >
                {reviewState === "clean" ? (
                  <Eye className="h-3.5 w-3.5 mr-1.5" />
                ) : (
                  <WarningMark className="h-3.5 w-3.5 mr-1.5" />
                )}
                {creatingPreview
                  ? t("admin.contentStudio.artifacts.creatingPreview", "Creating preview…")
                  : t("admin.contentStudio.artifacts.saveAndCreatePreview", "Save & create preview")}
              </Button>
              <Button size="sm" variant="secondary" onClick={onCopyMarkdown} disabled={!markdownText.trim()}>
                {t("admin.contentStudio.artifacts.copy", "Copy")}
              </Button>
              <Button size="sm" variant="secondary" onClick={onDownloadMarkdown} disabled={!markdownText.trim()}>
                {t("admin.contentStudio.artifacts.download", "Download")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={onLoadMarkdownFromSnapshot}
                disabled={isBusy || !selectedDraftId}
              >
                {t("admin.contentStudio.artifacts.loadFromDraft", "Load from latest draft")}
              </Button>
            </div>
            {reviewHint && (
              <p
                className={cn(
                  "text-xs font-medium leading-relaxed",
                  reviewState === "failed" ? "text-destructive" : "text-[color:var(--ink)] dark:text-[color:var(--gold-deep)]",
                )}
              >
                {reviewHint}
              </p>
            )}
            <p className="text-[10px] text-muted-foreground leading-relaxed">
              {t("admin.contentStudio.artifacts.previewOnlyPrefix", "Preview only — publishing (Update / Replace) happens in the")}{" "}
              <strong>{t("admin.contentStudio.artifacts.unitManager", "Unit Manager")}</strong>.
            </p>

            {restoreMarkdownText.trim() ? (
              <div className="rounded border bg-muted/30 p-2 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-muted-foreground">
                  {t("admin.contentStudio.artifacts.autosaveFound", "Local autosave found")}{" "}
                  {restoreMarkdownUpdatedAt ? `(${new Date(restoreMarkdownUpdatedAt).toLocaleString()})` : ""}.
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    type="button"
                    onClick={() => {
                      setMarkdownText(restoreMarkdownText);
                      toast.success(t("admin.contentStudio.toast.autosaveRestored"));
                    }}
                  >
                    {t("admin.contentStudio.artifacts.restore", "Restore")}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    type="button"
                    onClick={() => {
                      try {
                        if (markdownLocalStorageKey) localStorage.removeItem(markdownLocalStorageKey);
                      } catch {
                        // ignore
                      }
                      setRestoreMarkdownText("");
                      setRestoreMarkdownUpdatedAt(null);
                      toast.success(t("admin.contentStudio.toast.autosaveDiscarded"));
                    }}
                  >
                    {t("admin.contentStudio.artifacts.discard", "Discard")}
                  </Button>
                </div>
              </div>
            ) : null}

            <Textarea
              value={markdownText}
              onChange={(e) => setMarkdownText(e.target.value)}
              placeholder={t("admin.contentStudio.artifacts.noMarkdownPlaceholder", "No markdown yet. Run Creator first.")}
              className="min-h-[420px] font-mono text-xs"
            />
            <div className="text-xs text-muted-foreground">
              {t(
                "admin.contentStudio.artifacts.markdownTip",
                "Tip: Use “Edit content” (right) for section-based revisions; then save the markdown if you make manual edits.",
              )}
            </div>
          </TabsContent>

          <TabsContent value="rendered" className="mt-4 space-y-3">
            {markdownText.trim() ? (
              <>
                <div className="text-xs text-muted-foreground">
                  {markdownDirty ? (
                    <span className="text-[color:var(--ink)] dark:text-[color:var(--gold-deep)] font-medium">
                      {t("admin.contentStudio.artifacts.unsavedChanges", "Unsaved changes")}
                    </span>
                  ) : (
                    <span>{t("admin.contentStudio.artifacts.markdownSaved", "Markdown is saved.")}</span>
                  )}
                </div>

                {onAdoptChanges &&
                  (pendingBySection.size > 0 ? (
                    <div className="rounded-lg border-2 border-primary/40 bg-primary/5 px-3 py-3 text-xs space-y-2">
                      <div className="flex items-center gap-1.5 font-semibold text-primary">
                        <SparklesMark className="h-3.5 w-3.5" />
                        {pendingBySection.size === 1
                          ? t("admin.contentStudio.artifacts.revisedOne", "1 section revised — not yet in the Briefing")
                          : t("admin.contentStudio.artifacts.revisedMany", {
                              defaultValue: "{{n}} sections revised — not yet in the Briefing",
                              n: pendingBySection.size,
                            })}
                      </div>
                      <div className="text-[11px] leading-relaxed text-foreground">
                        {pendingBySection.size === 1
                          ? t("admin.contentStudio.artifacts.revisedHintOnePrefix", "The revised section is highlighted below. Click")
                          : t("admin.contentStudio.artifacts.revisedHintManyPrefix", "The revised sections are highlighted below. Click")}{" "}
                        <strong>{t("admin.contentStudio.artifacts.adoptChanges", "Adopt changes into Briefing")}</strong>{" "}
                        {pendingBySection.size === 1
                          ? t(
                              "admin.contentStudio.artifacts.revisedHintOneSuffix",
                              "to persist it — your instruction (the cause) and the resulting markdown (the effect) are written into a single new Briefing version. Unchanged sections are left untouched.",
                            )
                          : t(
                              "admin.contentStudio.artifacts.revisedHintManySuffix",
                              "to persist them — your instructions (the cause) and the resulting markdown (the effect) are written into a single new Briefing version. Unchanged sections are left untouched.",
                            )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <Button
                          size="sm"
                          className="h-8 text-xs shadow-none"
                          disabled={markdownDirty || adoptingChanges || !previewCurrent}
                          title={
                            markdownDirty
                              ? t("admin.contentStudio.artifacts.saveMarkdownFirst", "Save the markdown first")
                              : !previewCurrent
                                ? t("admin.contentStudio.artifacts.createPreviewFirstTitle", "Create & review a preview of the current state first")
                                : t("admin.contentStudio.artifacts.adoptAllTitle", "Adopt all revised sections into a new Briefing version")
                          }
                          onClick={() => onAdoptChanges()}
                        >
                          {adoptingChanges ? (
                            <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                          ) : (
                            <PlusCircle className="h-3.5 w-3.5 mr-1.5" />
                          )}
                          {pendingBySection.size === 1
                            ? t("admin.contentStudio.artifacts.adoptChanges", "Adopt changes into Briefing")
                            : t("admin.contentStudio.artifacts.adoptChangesMany", {
                                defaultValue: "Adopt {{n}} changes into Briefing",
                                n: pendingBySection.size,
                              })}
                        </Button>
                        {!previewCurrent && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs"
                            disabled={isBusy || !selectedDraftId || !markdownText.trim()}
                            onClick={onCreatePreview}
                          >
                            <Eye className="h-3.5 w-3.5 mr-1.5" />
                            {creatingPreview
                              ? t("admin.contentStudio.artifacts.creatingPreview", "Creating preview…")
                              : t("admin.contentStudio.artifacts.saveAndCreatePreview", "Save & create preview")}
                          </Button>
                        )}
                        {markdownDirty ? (
                          <span className="text-[11px] text-[color:var(--ink)] dark:text-[color:var(--gold-deep)] font-medium">
                            {t(
                              "admin.contentStudio.artifacts.saveMarkdownFirstHint",
                              "Save the markdown first — adoption reads the last saved draft, not unsaved edits.",
                            )}
                          </span>
                        ) : !previewCurrent ? (
                          <span className="text-[11px] text-[color:var(--ink)] dark:text-[color:var(--gold-deep)] font-medium">
                            {t("admin.contentStudio.artifacts.createPreviewFirstHint", "Create & review a preview of the current state first.")}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded border bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground leading-relaxed">
                      {t(
                        "admin.contentStudio.artifacts.autoAdoptHint",
                        "Sections you revise with an instruction are adopted into the Briefing automatically, so a future Creator run builds on them. Sections marked \"In Briefing\" below can be reverted with \"Refuse & revert\".",
                      )}
                    </div>
                  ))}

                {renderedSections.length > 0 ? (
                  <div className="space-y-4">
                    {renderedSections.map((block) => {
                      const label = sectionLabel(block.id);
                      const curated = curatedBySection.get(block.id);
                      const pending = pendingBySection.get(block.id);
                      return (
                        <div
                          key={block.id}
                          data-section-id={block.id}
                          className={cn(
                            "rounded-lg border bg-card p-4 space-y-2",
                            pending && "border-2 border-primary/60 shadow-none ring-1 ring-primary/20",
                          )}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                                {label}
                              </span>
                              {pending && (
                                <Badge
                                  variant="default"
                                  className="text-[10px] gap-1 bg-primary text-primary-foreground"
                                  title={t("admin.contentStudio.artifacts.revisedAtTitle", {
                                    defaultValue: "Revised {{date}}\nInstruction: {{instruction}}",
                                    date: new Date(pending.at).toLocaleString(),
                                    instruction: pending.instruction,
                                  })}
                                >
                                  <SparklesMark className="h-3 w-3" />
                                  {t("admin.contentStudio.artifacts.justRevised", "Just revised")}
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              {curated && (
                                <Badge
                                  variant="secondary"
                                  className="text-[10px] gap-1"
                                  title={new Date(curated.adoptedAt).toLocaleString()}
                                >
                                  <CheckCircle2 className="h-3 w-3" />
                                  {t("admin.contentStudio.artifacts.inBriefing", "In Briefing")}
                                </Badge>
                              )}
                              {(pending || curated) && onRefuseChanges && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-6 px-2 text-[11px] text-destructive border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                                  disabled={refusingSection === block.id}
                                  title={t(
                                    "admin.contentStudio.artifacts.refuseTitle",
                                    "Revert this section to the version it had before the revise (one step back) and remove it from the Briefing.",
                                  )}
                                  onClick={() => onRefuseChanges(block.id)}
                                >
                                  {refusingSection === block.id ? (
                                    <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                                  ) : (
                                    <Undo2 className="h-3 w-3 mr-1" />
                                  )}
                                  {t("admin.contentStudio.artifacts.refuseAndRevert", "Refuse & revert")}
                                </Button>
                              )}
                            </div>
                          </div>
                          {pending && (
                            <div className="rounded border border-primary/30 bg-background/60 px-2 py-1 text-[11px] text-muted-foreground leading-snug">
                              <span className="font-semibold text-foreground">
                                {t("admin.contentStudio.artifacts.yourInstruction", "Your instruction:")}
                              </span>{" "}
                              <span className="italic">{pending.instruction}</span>
                            </div>
                          )}
                          <MarkdownContent content={block.content} />
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-lg border bg-card p-4">
                    <MarkdownContent content={markdownText} />
                  </div>
                )}
              </>
            ) : (
              <div className="text-sm text-muted-foreground">
                {t("admin.contentStudio.artifacts.noMarkdownToRender", "No markdown to render yet.")}
              </div>
            )}
          </TabsContent>

          <TabsContent value="json" className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={onLoadFromSnapshot}
                disabled={isBusy || !selectedDraftId}
              >
                {t("admin.contentStudio.artifacts.loadDraftJson", "Load JSON from latest draft")}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={onSaveJson}
                disabled={isBusy || !selectedDraftId || !unitPackageJson.trim()}
              >
                {t("admin.contentStudio.artifacts.saveJsonDraft", "Save JSON as new draft")}
              </Button>
            </div>

            {preview.ok ? (
              <div className="rounded-lg border bg-muted/30 p-3">
                <pre className="text-xs font-mono whitespace-pre-wrap break-words">
                  {JSON.stringify(preview.pkg, null, 2)}
                </pre>
              </div>
            ) : (
              <div className="text-sm text-muted-foreground">{preview.error}</div>
            )}
          </TabsContent>

          <TabsContent value="diff" className="mt-4 space-y-3">
            {Array.isArray(draftSnapshots) && draftSnapshots.length > 0 ? (
              <>
                <div className="grid gap-3 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label>{t("admin.contentStudio.artifacts.diffLeft", "Left (older)")}</Label>
                    <Select
                      value={diffLeftSnapshotId || (draftSnapshots[0]?._id ? String(draftSnapshots[0]._id) : "")}
                      onValueChange={(v) => setDiffLeftSnapshotId(String(v))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={t("admin.contentStudio.artifacts.selectDraftVersion", "Select draft version")} />
                      </SelectTrigger>
                      <SelectContent>
                        {draftSnapshots.map((s: any) => (
                          <SelectItem key={String(s._id)} value={String(s._id)}>
                            {new Date(Number(s.createdAt)).toLocaleString()} • {String(s._id).slice(0, 8)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>{t("admin.contentStudio.artifacts.diffRight", "Right (newer)")}</Label>
                    <Select
                      value={diffRightSnapshotId || (draftSnapshots[0]?._id ? String(draftSnapshots[0]._id) : "")}
                      onValueChange={(v) => setDiffRightSnapshotId(String(v))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={t("admin.contentStudio.artifacts.selectDraftVersion", "Select draft version")} />
                      </SelectTrigger>
                      <SelectContent>
                        {draftSnapshots.map((s: any) => (
                          <SelectItem key={String(s._id)} value={String(s._id)}>
                            {new Date(Number(s.createdAt)).toLocaleString()} • {String(s._id).slice(0, 8)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-end justify-end gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      type="button"
                      onClick={() => {
                        const a = diffLeftSnapshotId;
                        const b = diffRightSnapshotId;
                        setDiffLeftSnapshotId(b);
                        setDiffRightSnapshotId(a);
                      }}
                      disabled={!diffLeftSnapshotId || !diffRightSnapshotId}
                    >
                      {t("admin.contentStudio.artifacts.swap", "Swap")}
                    </Button>
                  </div>
                </div>

                <div className="text-xs text-muted-foreground">
                  {t("admin.contentStudio.artifacts.diffLegendPrefix", "Green = added (right), red = removed (left). This compares")}{" "}
                  <b>{t("admin.contentStudio.artifacts.tabMarkdown", "Markdown")}</b>{" "}
                  {t("admin.contentStudio.artifacts.diffLegendSuffix", "between two draft versions.")}
                </div>

                <ScrollArea className="h-[420px] rounded border">
                  <div className="p-2 space-y-1">
                    {diffRows.length === 0 ? (
                      <div className="text-sm text-muted-foreground">{t("admin.contentStudio.artifacts.noDiff", "No diff.")}</div>
                    ) : (
                      diffRows.map((row, idx) => {
                        const leftClass =
                          row.left?.op === "del"
                            ? "bg-[color:var(--red-soft)] text-[color:var(--ink)] dark:bg-[color:var(--red-soft)] dark:text-[color:var(--red-deep)]"
                            : "bg-transparent";
                        const rightClass =
                          row.right?.op === "add"
                            ? "bg-[color:var(--green-soft)] text-[color:var(--ink)] dark:bg-[color:var(--green-soft)] dark:text-[color:var(--green)]"
                            : "bg-transparent";
                        return (
                          <div key={idx} className="grid grid-cols-2 gap-2">
                            <div
                              className={cn(
                                "min-h-[20px] rounded px-2 py-1 font-mono text-xs whitespace-pre-wrap break-words",
                                leftClass,
                              )}
                            >
                              {row.left ? row.left.line : ""}
                            </div>
                            <div
                              className={cn(
                                "min-h-[20px] rounded px-2 py-1 font-mono text-xs whitespace-pre-wrap break-words",
                                rightClass,
                              )}
                            >
                              {row.right ? row.right.line : ""}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </ScrollArea>
              </>
            ) : (
              <div className="text-sm text-muted-foreground">
                {t("admin.contentStudio.artifacts.noDraftVersions", "No draft versions yet. Run Creator first.")}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
