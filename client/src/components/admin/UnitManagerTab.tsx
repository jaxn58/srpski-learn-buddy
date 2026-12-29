import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { useState, useMemo, useEffect, useRef, Fragment } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { MarkdownContent } from "@/components/MarkdownContent";
import {
  collectCognateCandidatesFromResult,
  isTranslatorQualityGuardError,
  isUntranslatedLearnerPromptIssue,
  confirmedCognateTermsInIssue,
  parseUntranslatedPromptGuardFailures,
  partitionTranslatorQualityIssues,
  shortVerifierErrorMessage,
} from "@/components/admin/contentStudio/utils/parseTranslatorGuardError";
import { BetaUnitsLimitCard } from "@/components/admin/BetaUnitsLimitCard";
import { Search, ExternalLink, Eye, ArrowUpCircle, XCircle, Loader2, WifiOff, Wifi, Trash2, AlertTriangle, Languages, ChevronDown, ChevronRight } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  PreviewStatusBanner,
  type PreviewCreationStateShape,
} from "@/components/admin/contentStudio/PreviewStatusBanner";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
type ReleaseStatus = "published" | "preview" | "offline";

interface LangVersion {
  title: string;
  description?: string;
  releaseStatus: string;
  isOffline: boolean;
  sectionCount: number;
  testCount: number;
  vocabCount: number;
  latestContentUpdatedAt?: number;
}

interface UnitOverview {
  unitNumber: number;
  moduleName?: string;
  moduleNumber?: number;
  deTranslationStale?: boolean;
  versions: Record<string, LangVersion>;
}

type ModuleGroupKey = number | "none";

const LANG_LABELS: Record<string, string> = {
  en: "English",
  de: "Deutsch",
  es: "Espanol",
  fr: "Francais",
};

// SR<->DE verifier report types (mirror of convex/contentStudio/_verifier.ts)
type VerifierSeverityClient = "info" | "warning" | "critical";
type VerifierItemKindClient = "vocabulary" | "test" | "section" | "metadata";
interface VerifierIssueClient {
  itemKey: string;
  itemLabel: string;
  itemKind: VerifierItemKindClient;
  severity: VerifierSeverityClient;
  code: string;
  issue: string;
  suggestion?: string;
}
interface VerifierReportClient {
  itemsChecked: number;
  issues: VerifierIssueClient[];
  criticals: VerifierIssueClient[];
  warnings: VerifierIssueClient[];
  infos: VerifierIssueClient[];
  durationMs: number;
  provider: string | null;
  model: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  thinkingTokens: number | null;
  estimatedCostUsd: number | null;
  error?: string;
  pass: "pass1" | "pass2";
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Tiny colored dot indicating language version status. */
function langDot(version: LangVersion | undefined) {
  if (!version) return <span className="inline-block h-2 w-2 rounded-full bg-muted-foreground/25" title="missing" />;
  if (version.isOffline) return <span className="inline-block h-2 w-2 rounded-full bg-muted-foreground/40" title="offline" />;
  if (version.releaseStatus === "preview") return <span className="inline-block h-2 w-2 rounded-full bg-[color:var(--gold-deep)]" title="preview" />;
  return <span className="inline-block h-2 w-2 rounded-full bg-[color:var(--green)]" title="published" />;
}

function statusBadge(status: string | undefined, isOffline: boolean) {
  if (isOffline) {
    return <Badge variant="outline" className="text-muted-foreground">offline (toggle)</Badge>;
  }
  switch (status) {
    case "published":
      return <Badge className="bg-[color:var(--green-soft)] px-2 py-0.5 text-[color:var(--ink)] hover:bg-[color:var(--green-soft)]">published</Badge>;
    case "preview":
      return <Badge className="bg-[color:var(--gold-soft)] px-2 py-0.5 text-[color:var(--ink)] hover:bg-[color:var(--gold-soft)]">preview</Badge>;
    case "offline":
      return <Badge variant="outline" className="text-muted-foreground">offline</Badge>;
    default:
      return <Badge className="bg-[color:var(--green-soft)] px-2 py-0.5 text-[color:var(--ink)] hover:bg-[color:var(--green-soft)]">published</Badge>;
  }
}

function langFlag(lang: string) {
  return LANG_LABELS[lang] ?? lang.toUpperCase();
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
interface UnitManagerTabProps {
  /** Map of unitNumber -> timestamp for units that were recently translated to DE. */
  recentlyTranslatedUnits?: Map<number, number>;
  /** Called when a translation completes, so the parent can highlight the unit. */
  onTranslationComplete?: (unitNumber: number) => void;
}

export function UnitManagerTab({ recentlyTranslatedUnits, onTranslationComplete }: UnitManagerTabProps) {
  const overview = useQuery(api.contentStudio.getUnitManagementOverview);
  const promotePreview = useMutation(api.contentStudio.promoteLanguagePreviewToPublished);
  const offlinePreview = useMutation(api.contentStudio.takeLanguagePreviewOffline);
  const setUnitOffline = useMutation(api.units.setUnitOffline);
  const deleteUnitFull = useMutation(api.contentStudio.deleteUnitFull);
  const doTranslate = useAction(api.contentStudio.translatePublishedUnitEnToDe);
  const doRetryDe = useAction(api.contentStudio.retryDeTranslationForSelectedIssues);
  const addTranslatorCognates = useMutation(api.contentStudio.addTranslatorCognates);

  type CognateAcceptPrompt = {
    terms: string[];
    errorMessage: string;
  };
  const [cognateAcceptPrompt, setCognateAcceptPrompt] = useState<CognateAcceptPrompt | null>(null);
  const [cognateAcceptBusy, setCognateAcceptBusy] = useState(false);
  const [savedCognateTerms, setSavedCognateTerms] = useState<Set<string>>(new Set());

  const acceptCognateTerms = async (terms: string[]) => {
    const unique = [...new Set(terms.map((t) => t.trim().toLowerCase()).filter(Boolean))];
    if (unique.length === 0) {
      toast.error("Kein Cognate-Wort erkannt.");
      return;
    }
    setCognateAcceptBusy(true);
    try {
      const res = await addTranslatorCognates({
        terms: unique,
        note: "Akzeptiert im Translation Report",
      });
      setSavedCognateTerms((prev) => {
        const next = new Set(prev);
        for (const t of [...res.added, ...res.alreadyPresent]) next.add(t);
        return next;
      });
      if (res.added.length > 0) {
        toast.success(`Cognate gespeichert: ${res.added.join(", ")}`);
      } else {
        toast.info(`Bereits bekannt: ${res.alreadyPresent.join(", ")}`);
      }
    } catch (e: any) {
      toast.error(e?.message || "Cognate speichern fehlgeschlagen.");
    } finally {
      setCognateAcceptBusy(false);
    }
  };

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "preview" | "missing_de" | "de_outdated">("all");
  const [openModules, setOpenModules] = useState<Set<ModuleGroupKey>>(new Set());
  const [selectedUnit, setSelectedUnit] = useState<number | null>(null);
  const [detailLang, setDetailLang] = useState<string>("en");
  const [inlinePreviewOpen, setInlinePreviewOpen] = useState(false);
  const [inlinePreviewSection, setInlinePreviewSection] = useState<{ contentType: string; content: string; tests?: any[] } | null>(null);
  const [diffOpen, setDiffOpen] = useState(false);

  const [promoteConfirm, setPromoteConfirm] = useState("");
  const [offlineConfirm, setOfflineConfirm] = useState("");
  const [publishMode, setPublishMode] = useState<"update" | "replace">("update");
  const [running, setRunning] = useState(false);

  const [unitOfflineConfirm, setUnitOfflineConfirm] = useState("");
  const [unitDeleteConfirm, setUnitDeleteConfirm] = useState("");

  // Latest preview-creation status for the expanded unit (from contentDrafts.publishState)
  const unitPreviewInfo = useQuery(
    api.contentStudio.getLatestPreviewCreationStateForUnit,
    selectedUnit != null ? { unitNumber: selectedUnit } : "skip",
  );

  // Live status of the batched deleteUnitFull cascade (see processUnitDeletionBatch).
  // Reactive: updates automatically as the backend job progresses, no polling needed.
  const unitDeletionJob = useQuery(
    api.contentStudio.getUnitDeletionJob,
    selectedUnit != null ? { unitNumber: selectedUnit } : "skip",
  );
  const handledDeletionJobRef = useRef<string | null>(null);
  useEffect(() => {
    if (!unitDeletionJob) return;
    const key = `${unitDeletionJob._id}:${unitDeletionJob.status}`;
    if (handledDeletionJobRef.current === key) return;
    if (unitDeletionJob.status === "completed") {
      handledDeletionJobRef.current = key;
      toast.success(`Unit ${unitDeletionJob.unitNumber} wurde vollstaendig geloescht.`);
      setSelectedUnit(null);
    } else if (unitDeletionJob.status === "failed") {
      handledDeletionJobRef.current = key;
      toast.error(`Loeschung von Unit ${unitDeletionJob.unitNumber} fehlgeschlagen: ${unitDeletionJob.error ?? "Unbekannter Fehler"}`);
    }
  }, [unitDeletionJob]);

  // Translation workflow state
  const [translateOpen, setTranslateOpen] = useState(false);
  const [translateSource, setTranslateSource] = useState<"published" | "preview">("published");
  const [translateProvider, setTranslateProvider] = useState<"gemini" | "openai">("gemini");
  const [translateConfirm, setTranslateConfirm] = useState("");
  const [translateRunning, setTranslateRunning] = useState(false);
  const [translateReport, setTranslateReport] = useState<{
    totalDurationMs: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    totalThinkingTokens: number;
    totalCostUsd: number | null;
    stepCount: number;
    qualityIssueCount: number;
    cognateCandidates?: string[];
    steps: Array<{
      step: string;
      provider: string;
      model: string;
      durationMs: number;
      inputTokens: number | null;
      outputTokens: number | null;
      thinkingTokens: number | null;
      totalTokens: number | null;
      estimatedCostUsd: number | null;
      qualityIssues: string[];
    }>;
    verifier?: {
      pass1: VerifierReportClient;
      pass2: VerifierReportClient | null;
      retryAttempted: boolean;
      finalCriticalCount: number;
      finalWarningCount: number;
    } | null;
  } | null>(null);

  // ── Manual retry workflow state ─────────────────────────────────────────────
  // Tracks which DE release slot the last translation wrote to (needed by the
  // selective retry action so it can upsert into the same preview unitVersion).
  const [translateMeta, setTranslateMeta] = useState<{
    targetReleaseStatus: "preview" | "published";
    previewUnitVersion?: number;
  } | null>(null);
  // User-selected verifier issues (by itemKey) that should be retried.
  const [selectedIssueKeys, setSelectedIssueKeys] = useState<Set<string>>(new Set());
  // Where the retry should write back to. Default to "preview" — admin can pick
  // "published" if the current translation is already promoted and they want to
  // patch-fix it directly (rare but supported).
  const [retryTargetReleaseStatus, setRetryTargetReleaseStatus] =
    useState<"preview" | "published">("preview");
  const [retryRunning, setRetryRunning] = useState(false);
  const [retryHistory, setRetryHistory] = useState<
    Array<{ retriedKeys: string[]; timestamp: number }>
  >([]);

  // Auto-fade: force re-render every minute so "X min ago" updates, and entries older than 30 min disappear
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!recentlyTranslatedUnits || recentlyTranslatedUnits.size === 0) return;
    const id = setInterval(() => setTick((t) => t + 1), 60_000);
    return () => clearInterval(id);
  }, [recentlyTranslatedUnits]);

  /** Returns minutes-ago string if this unit was recently translated, otherwise null. */
  const recentTranslationInfo = (unitNumber: number): string | null => {
    const ts = recentlyTranslatedUnits?.get(unitNumber);
    if (!ts) return null;
    const minutesAgo = Math.floor((Date.now() - ts) / 60_000);
    if (minutesAgo >= 30) return null; // expired
    if (minutesAgo < 1) return "just now";
    return `${minutesAgo} min ago`;
  };

  // Detail queries (skip if no unit selected)
  const detailEn = useQuery(
    api.contentStudio.getUnitLanguageDetail,
    selectedUnit != null ? { unitNumber: selectedUnit, language: "en" } : "skip" as any
  );
  const detailDe = useQuery(
    api.contentStudio.getUnitLanguageDetail,
    selectedUnit != null ? { unitNumber: selectedUnit, language: "de" } : "skip" as any
  );

  const detail = detailLang === "de" ? detailDe : detailEn;

  // Pre-translation info (loads when translation dialog is open)
  const translatePreviewInfo = useQuery(
    api.contentStudio.getUnitTranslationPreviewEnToDe,
    translateOpen && selectedUnit != null
      ? { unitNumber: selectedUnit, sourceReleaseStatus: translateSource }
      : ("skip" as any)
  );

  // Filter logic
  const filteredUnits = useMemo(() => {
    if (!overview) return [];
    let list = [...overview];

    // Text search
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter((u) => {
        const uStr = `U${u.unitNumber} ${u.versions.en?.title ?? ""} ${u.versions.de?.title ?? ""} M${u.moduleNumber ?? ""}`.toLowerCase();
        return uStr.includes(q);
      });
    }

    // Status filter
    if (statusFilter === "published") {
      list = list.filter((u) => Object.values(u.versions).some((v: any) => v.releaseStatus === "published" && !v.isOffline));
    } else if (statusFilter === "preview") {
      list = list.filter((u) => Object.values(u.versions).some((v: any) => v.releaseStatus === "preview"));
    } else if (statusFilter === "missing_de") {
      list = list.filter((u) => {
        const de = u.versions.de;
        if (!de) return true;
        const en = u.versions.en;
        if (!en) return false;
        const hasFewSections = de.sectionCount < Math.ceil(en.sectionCount / 2);
        const hasNoTests = en.testCount > 0 && de.testCount === 0;
        return hasFewSections || hasNoTests;
      });
    } else if (statusFilter === "de_outdated") {
      list = list.filter((u) => u.deTranslationStale === true);
    }

    return list;
  }, [overview, search, statusFilter]);

  const moduleGroups = useMemo(() => {
    const groups = new Map<ModuleGroupKey, UnitOverview[]>();
    for (const unit of filteredUnits) {
      const key: ModuleGroupKey = unit.moduleNumber ?? "none";
      const list = groups.get(key) ?? [];
      list.push(unit);
      groups.set(key, list);
    }
    return [...groups.entries()].sort((a, b) => {
      if (a[0] === "none") return 1;
      if (b[0] === "none") return -1;
      return a[0] - b[0];
    });
  }, [filteredUnits]);

  const filtersActive = search.trim() !== "" || statusFilter !== "all";

  // Selected unit data from overview
  const selectedOverview = useMemo(
    () => overview?.find((u: UnitOverview) => u.unitNumber === selectedUnit) ?? null,
    [overview, selectedUnit]
  );

  // Available languages for selected unit
  const availableLangs = useMemo(() => {
    if (!selectedOverview) return [];
    return Object.keys(selectedOverview.versions).sort();
  }, [selectedOverview]);

  // Handlers
  const handlePromote = async (unitNumber: number, language: string, mode: "update" | "replace" = "update") => {
    const confirmStr = mode === "replace"
      ? `REPLACE ${language.toUpperCase()} UNIT ${unitNumber}`
      : `PUBLISH ${language.toUpperCase()} UNIT ${unitNumber}`;
    if (promoteConfirm !== confirmStr) {
      toast.error(`Please type "${confirmStr}" to confirm.`);
      return;
    }
    setRunning(true);
    try {
      const result = await promotePreview({ unitNumber, language, confirm: confirmStr, mode });
      const modeLabel = mode === "replace" ? "replaced (full)" : "promoted (update)";
      let msg = `${langFlag(language)} version of Unit ${unitNumber} ${modeLabel} to published.`;
      if ((result as any)?.deduplicated?.deduplicatedCount > 0) {
        const d = (result as any).deduplicated;
        msg += ` | Dedup: ${d.deduplicatedCount} duplicate(s) removed, ${d.progressRemapped} progress row(s) remapped.`;
      }
      toast.success(msg);
      setPromoteConfirm("");
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to promote preview.");
    } finally {
      setRunning(false);
    }
  };

  const handleOffline = async (unitNumber: number, language: string) => {
    const confirmStr = `OFFLINE ${language.toUpperCase()} PREVIEW UNIT ${unitNumber}`;
    if (offlineConfirm !== confirmStr) {
      toast.error(`Please type "${confirmStr}" to confirm.`);
      return;
    }
    setRunning(true);
    try {
      await offlinePreview({ unitNumber, language, confirm: confirmStr });
      toast.success(`${langFlag(language)} preview of Unit ${unitNumber} taken offline.`);
      setOfflineConfirm("");
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to take preview offline.");
    } finally {
      setRunning(false);
    }
  };

  const handleSetUnitOffline = async (unitNumber: number, goOffline: boolean) => {
    const confirmStr = goOffline ? `OFFLINE UNIT ${unitNumber}` : `ONLINE UNIT ${unitNumber}`;
    if (unitOfflineConfirm !== confirmStr) {
      toast.error(`Please type "${confirmStr}" to confirm.`);
      return;
    }
    setRunning(true);
    try {
      await setUnitOffline({ unitNumber, offline: goOffline, confirm: confirmStr });
      toast.success(
        goOffline
          ? `Unit ${unitNumber} is now offline (hidden for all users).`
          : `Unit ${unitNumber} is back online.`
      );
      setUnitOfflineConfirm("");
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to update unit status.");
    } finally {
      setRunning(false);
    }
  };

  const handleDeleteUnitFull = async (unitNumber: number) => {
    const confirmStr = `DELETE UNIT ${unitNumber}`;
    if (unitDeleteConfirm !== confirmStr) {
      toast.error(`Please type "${confirmStr}" to confirm.`);
      return;
    }
    setRunning(true);
    try {
      // deleteUnitFull only starts the (async, batched) deletion job — a
      // full deletion can touch thousands of rows across many tables and
      // does not fit in a single Convex function execution. Progress is
      // shown live below via getUnitDeletionJob; see processUnitDeletionBatch.
      await deleteUnitFull({ unitNumber, confirm: confirmStr });
      toast.info(`Loeschung fuer Unit ${unitNumber} gestartet. Fortschritt wird unten live angezeigt.`);
      setUnitDeleteConfirm("");
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to start unit deletion.");
    } finally {
      setRunning(false);
    }
  };

  // Toggle a single verifier-issue key in the selection set (pure, no retry).
  const toggleIssueKey = (key: string) => {
    setSelectedIssueKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // Select / clear all issues currently rendered in the verifier panel.
  const selectAllIssueKeys = (keys: string[]) => {
    setSelectedIssueKeys((prev) => {
      const next = new Set(prev);
      for (const k of keys) next.add(k);
      return next;
    });
  };
  const clearAllSelectedIssues = () => setSelectedIssueKeys(new Set());

  const handleRunRetry = async () => {
    if (!selectedUnit) return;
    if (!translateReport?.verifier) return;
    if (selectedIssueKeys.size === 0) return;

    const pv = translateReport.verifier;
    const allIssues: VerifierIssueClient[] = [
      ...pv.pass1.issues,
      ...(pv.pass2?.issues ?? []),
    ];
    const dedup = new Map<string, VerifierIssueClient>();
    for (const iss of allIssues) {
      if (!selectedIssueKeys.has(iss.itemKey)) continue;
      const prev = dedup.get(iss.itemKey);
      if (!prev) {
        dedup.set(iss.itemKey, iss);
        continue;
      }
      const order = { critical: 0, warning: 1, info: 2 } as const;
      if (order[iss.severity] < order[prev.severity]) {
        dedup.set(iss.itemKey, iss);
      }
    }
    const payloadIssues = Array.from(dedup.values()).map((iss) => ({
      itemKey: iss.itemKey,
      itemKind: iss.itemKind,
      itemLabel: iss.itemLabel,
      severity: iss.severity,
      issue: iss.issue,
      suggestion: iss.suggestion,
    }));
    const priorIssues = allIssues.map((iss) => ({
      itemKey: iss.itemKey,
      itemKind: iss.itemKind,
      itemLabel: iss.itemLabel,
      severity: iss.severity,
      code: iss.code,
      issue: iss.issue,
      suggestion: iss.suggestion,
    }));

    if (payloadIssues.length === 0) {
      toast.error("No valid issues selected.");
      return;
    }
    if (retryTargetReleaseStatus === "preview" && !translateMeta?.previewUnitVersion) {
      toast.error(
        "Cannot target 'preview' — the preview unitVersion from the last translation is missing."
      );
      return;
    }

    const confirmStr = `RETRY UNIT ${selectedUnit} SR TO DE`;
    setRetryRunning(true);
    try {
      const result = (await doRetryDe({
        unitNumber: selectedUnit,
        confirm: confirmStr,
        selectedIssues: payloadIssues,
        priorIssues,
        preferredProvider: translateProvider,
        targetReleaseStatus: retryTargetReleaseStatus,
        previewUnitVersion:
          retryTargetReleaseStatus === "preview"
            ? translateMeta?.previewUnitVersion
            : undefined,
        sourceReleaseStatus: translateSource,
      } as any)) as any;

      const retriedKeys = new Set<string>(
        Array.isArray(result?.retriedKeys) ? result.retriedKeys.map(String) : []
      );
      const savedCheck: VerifierReportClient | null =
        result?.translationStats?.verifier?.pass1 ?? null;
      const savedQualitySteps = (
        Array.isArray(result?.translationStats?.steps) ? result.translationStats.steps : []
      ).filter(
        (step: { qualityIssues?: string[] }) => (step.qualityIssues?.length ?? 0) > 0
      );

      setTranslateReport((prev) => {
        if (!prev || !savedCheck) return prev;
        const steps = [
          ...prev.steps.map((step) => ({ ...step, qualityIssues: [] as string[] })),
          ...savedQualitySteps,
        ];
        return {
          ...prev,
          steps,
          qualityIssueCount: steps.reduce((sum, step) => sum + step.qualityIssues.length, 0),
          cognateCandidates:
            result?.translationStats?.cognateCandidates ?? prev.cognateCandidates,
          verifier: {
            pass1: savedCheck,
            pass2: null,
            retryAttempted: true,
            finalCriticalCount: savedCheck.criticals.length,
            finalWarningCount: savedCheck.warnings.length,
          },
        };
      });
      setRetryHistory((prev) => [
        ...prev,
        { retriedKeys: Array.from(retriedKeys), timestamp: Date.now() },
      ]);
      setSelectedIssueKeys(new Set());

      const remainCrit = savedCheck?.criticals.length ?? 0;
      const remainWarn = savedCheck?.warnings.length ?? 0;
      if (!savedCheck) {
        toast.error("The repair was saved, but the check of the saved text failed.");
      } else if (remainCrit === 0 && remainWarn === 0) {
        toast.success(
          `Retry done — ${retriedKeys.size} item(s) re-translated, no remaining issues.`
        );
      } else {
        toast.success(
          `Retry done — ${retriedKeys.size} item(s) re-translated (remaining: ${remainCrit} critical, ${remainWarn} warning).`
        );
      }
      const cognates = collectCognateCandidatesFromResult(result);
      if (cognates.length > 0) {
        setCognateAcceptPrompt({ terms: cognates, errorMessage: "" });
      }
    } catch (e: any) {
      toast.error(e?.message ?? "Retry failed.");
    } finally {
      setRetryRunning(false);
    }
  };

  const handleTranslate = async () => {
    if (!selectedUnit) return;
    const confirmStr = `TRANSLATE UNIT ${selectedUnit} SR TO DE`;
    if (translateConfirm !== confirmStr) {
      toast.error(`Please type "${confirmStr}" to confirm.`);
      return;
    }
    setTranslateRunning(true);
    setTranslateReport(null);
    try {
      const result = await doTranslate({
        unitNumber: selectedUnit,
        confirm: confirmStr,
        preferredProvider: translateProvider,
        sourceReleaseStatus: translateSource,
        targetReleaseStatus: "preview",
      } as any) as any;
      if (result?.translationStats) {
        setTranslateReport(result.translationStats);
      }
      setTranslateMeta({
        targetReleaseStatus: (result?.targetReleaseStatus ?? "preview") as "preview" | "published",
        previewUnitVersion:
          typeof result?.previewUnitVersion === "number" ? result.previewUnitVersion : undefined,
      });
      setRetryTargetReleaseStatus(
        (result?.targetReleaseStatus ?? "preview") as "preview" | "published"
      );
      setSelectedIssueKeys(new Set());
      setRetryHistory([]);
      toast.success(`DE translation for Unit ${selectedUnit} written to preview.`);
      setTranslateConfirm("");
      onTranslationComplete?.(selectedUnit);
      const cognates = collectCognateCandidatesFromResult(result);
      if (cognates.length > 0) {
        setCognateAcceptPrompt({ terms: cognates, errorMessage: "" });
      }
    } catch (e: any) {
      const message = String(e?.message ?? e ?? "");
      const terms = parseUntranslatedPromptGuardFailures(message);
      if (isTranslatorQualityGuardError(message) && terms.length > 0) {
        setCognateAcceptPrompt({ terms, errorMessage: message });
      } else {
        toast.error(message || "Translation failed.");
      }
    } finally {
      setTranslateRunning(false);
    }
  };

  const handleAcceptCognatesAndRetryTranslate = async () => {
    if (!cognateAcceptPrompt) return;
    try {
      await acceptCognateTerms(cognateAcceptPrompt.terms);
      setCognateAcceptPrompt(null);
    } catch (e: any) {
      toast.error(e?.message || "Cognates speichern fehlgeschlagen.");
    }
  };

  // Loading state
  if (!overview) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        <span className="ml-2 text-muted-foreground">Loading units...</span>
      </div>
    );
  }

  const moduleKeyOf = (unit: UnitOverview): ModuleGroupKey => unit.moduleNumber ?? "none";

  const isModuleOpen = (key: ModuleGroupKey) => filtersActive || openModules.has(key);

  const toggleModule = (key: ModuleGroupKey) => {
    if (filtersActive) return;
    const willClose = openModules.has(key);
    setOpenModules((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    if (willClose && selectedUnit != null) {
      const selected = overview.find((u: UnitOverview) => u.unitNumber === selectedUnit);
      if (selected && moduleKeyOf(selected) === key) {
        setSelectedUnit(null);
      }
    }
  };

  const selectUnit = (unitNumber: number) => {
    // These confirm-strings/modes are contextual to whichever unit is open.
    // Without resetting them here, a confirmation typed for one unit (e.g.
    // "DELETE UNIT 1") stays in state and is shown again when switching to a
    // different unit's detail view, which is misleading and could enable a
    // destructive action for the wrong unit if the text happens to match.
    setPromoteConfirm("");
    setOfflineConfirm("");
    setPublishMode("update");
    setUnitOfflineConfirm("");
    setUnitDeleteConfirm("");

    if (selectedUnit === unitNumber) {
      setSelectedUnit(null);
      return;
    }
    setSelectedUnit(unitNumber);
    const u = filteredUnits.find((unit) => unit.unitNumber === unitNumber);
    if (u) {
      const key = moduleKeyOf(u);
      setOpenModules((prev) => {
        if (prev.has(key)) return prev;
        const next = new Set(prev);
        next.add(key);
        return next;
      });
      const langs = Object.keys(u.versions).sort();
      if (langs.length > 0 && !u.versions[detailLang]) {
        setDetailLang(langs[0]);
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Beta unit limit (admin-tunable via platformConfig.betaMaxUnits) */}
      <BetaUnitsLimitCard />

      {/* Filters row */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="absolute left-2 top-2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-9 w-[200px]"
            placeholder="Search..."
          />
        </div>

        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
          <SelectTrigger className="h-9 w-[150px] text-xs">
            <SelectValue placeholder="Filter" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="published">Has published</SelectItem>
            <SelectItem value="preview">Has preview</SelectItem>
            <SelectItem value="missing_de">Missing DE</SelectItem>
            <SelectItem value="de_outdated">DE outdated</SelectItem>
          </SelectContent>
        </Select>

        <Badge variant="secondary" className="text-xs">{filteredUnits.length} / {overview.length}</Badge>
      </div>

      {/* Units table */}
      <div className="rounded-md border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="px-3 py-2 text-left font-medium text-xs w-[60px]">Unit</th>
              <th className="px-3 py-2 text-left font-medium text-xs">Title</th>
              <th className="px-3 py-2 text-left font-medium text-xs w-[100px]">EN</th>
              <th className="px-3 py-2 text-left font-medium text-xs w-[140px]">DE</th>
              <th className="px-3 py-2 text-right font-medium text-xs w-[80px]">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredUnits.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-muted-foreground">No units match filters.</td>
              </tr>
            )}
            {moduleGroups.map(([moduleKey, units]) => {
              const open = isModuleOpen(moduleKey);
              const moduleTitle = moduleKey === "none"
                ? undefined
                : units.find((unit) => unit.moduleName)?.moduleName;
              return (
                <Fragment key={String(moduleKey)}>
                  <tr
                    className={`border-b bg-muted/30 transition-colors ${filtersActive ? "" : "cursor-pointer hover:bg-accent/50"}`}
                    onClick={() => toggleModule(moduleKey)}
                  >
                    <td colSpan={5} className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        {open
                          ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        }
                        <span className="text-sm font-medium">
                          {moduleKey === "none" ? "Ohne Modul" : `Modul ${moduleKey}`}
                        </span>
                        {moduleTitle && (
                          <span className="text-xs text-muted-foreground truncate">{moduleTitle}</span>
                        )}
                        <Badge variant="secondary" className="ml-auto text-[10px]">{units.length}</Badge>
                      </div>
                    </td>
                  </tr>
                  {open && units.map((u) => {
                    const isSelected = selectedUnit === u.unitNumber;
                    const isRecent = recentlyTranslatedUnits?.has(u.unitNumber) ?? false;
                    return (
                      <Fragment key={u.unitNumber}>
                  <tr
                    className={`border-b cursor-pointer transition-colors hover:bg-accent/50 ${isSelected ? "bg-accent" : ""}`}
                    onClick={() => selectUnit(u.unitNumber)}
                  >
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1 pl-4">
                        {isSelected
                          ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        }
                        <span className="font-mono text-xs font-medium">U{u.unitNumber}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <span className="truncate block max-w-[300px]">
                        {u.versions.en?.title ?? u.versions.de?.title ?? `Unit ${u.unitNumber}`}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      {u.versions.en
                        ? statusBadge(u.versions.en.releaseStatus, u.versions.en.isOffline)
                        : <Badge variant="outline" className="text-muted-foreground text-[10px]">missing</Badge>
                      }
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1">
                        {u.versions.de
                          ? statusBadge(u.versions.de.releaseStatus, u.versions.de.isOffline)
                          : <Badge variant="outline" className="text-muted-foreground text-[10px]">missing</Badge>
                        }
                        {u.deTranslationStale && (
                          <AlertTriangle className="h-3 w-3 text-[color:var(--ink)] shrink-0" aria-label="DE translation outdated" />
                        )}
                        {isRecent && (
                          <Badge variant="outline" className="text-[10px] px-1 py-0 border-[color:var(--line-soft)] text-[color:var(--ink)]">NEW</Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0"
                          title="Open in App"
                          onClick={() => window.open(`/unit/${u.unitNumber}`, "_blank")}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                  {isSelected && selectedOverview && (
                    <tr className="border-b">
                      <td colSpan={5} className="p-0">
                        <InlineDetailCard
                          selectedOverview={selectedOverview}
                          detailLang={detailLang}
                          setDetailLang={setDetailLang}
                          availableLangs={availableLangs}
                          detailEn={detailEn}
                          detailDe={detailDe}
                          promoteConfirm={promoteConfirm}
                          setPromoteConfirm={setPromoteConfirm}
                          offlineConfirm={offlineConfirm}
                          setOfflineConfirm={setOfflineConfirm}
                          publishMode={publishMode}
                          setPublishMode={setPublishMode}
                          unitOfflineConfirm={unitOfflineConfirm}
                          setUnitOfflineConfirm={setUnitOfflineConfirm}
                          unitDeleteConfirm={unitDeleteConfirm}
                          setUnitDeleteConfirm={setUnitDeleteConfirm}
                          running={running}
                          onPromote={handlePromote}
                          onOffline={handleOffline}
                          onSetUnitOffline={handleSetUnitOffline}
                          onDeleteUnitFull={handleDeleteUnitFull}
                          onOpenPreview={(section) => { setInlinePreviewSection(section); setInlinePreviewOpen(true); }}
                          onOpenDiff={() => setDiffOpen(true)}
                          onOpenTranslate={(source) => { setTranslateSource(source); setTranslateConfirm(""); setTranslateOpen(true); }}
                          recentTranslationInfo={recentTranslationInfo(selectedOverview.unitNumber)}
                          unitDeletionJob={unitDeletionJob ?? null}
                          previewInfo={
                            unitPreviewInfo
                              ? {
                                  draftId: String(unitPreviewInfo.draftId),
                                  previewState: unitPreviewInfo.previewState as PreviewCreationStateShape,
                                }
                              : null
                          }
                        />
                      </td>
                    </tr>
                  )}
                      </Fragment>
                    );
                  })}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Hint when no unit is selected */}
      {!selectedUnit && (
        <div className="text-center text-sm text-muted-foreground py-2">
          Click a row to expand unit details.
        </div>
      )}

      {/* Inline Preview Dialog */}
      <Dialog open={inlinePreviewOpen} onOpenChange={setInlinePreviewOpen}>
        <DialogContent className="w-[95vw] max-w-[95vw] sm:w-[80vw] sm:max-w-[80vw] max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {inlinePreviewSection?.contentType ?? "Preview"}{" "}
              <Badge variant="outline" className="ml-2">{langFlag(detailLang)}</Badge>
            </DialogTitle>
            <DialogDescription>
              Unit {selectedUnit} — Rendered Markdown
              {inlinePreviewSection?.tests && inlinePreviewSection.tests.length > 0 && (
                <span className="ml-2">+ {inlinePreviewSection.tests.length} test questions</span>
              )}
            </DialogDescription>
          </DialogHeader>
          {inlinePreviewSection && (
            <ScrollArea className="max-h-[70vh]">
              <MarkdownContent content={inlinePreviewSection.content} />

              {/* Render test questions when this is the testIntroduction section */}
              {inlinePreviewSection.tests && inlinePreviewSection.tests.length > 0 && (
                <div className="mt-6 space-y-4">
                  <Separator />
                  <h3 className="text-sm font-semibold">Test Questions ({inlinePreviewSection.tests.length})</h3>
                  {(() => {
                    // Group tests by category
                    const byCategory = new Map<string, any[]>();
                    for (const t of inlinePreviewSection.tests) {
                      const cat = t.category || "uncategorized";
                      if (!byCategory.has(cat)) byCategory.set(cat, []);
                      byCategory.get(cat)!.push(t);
                    }
                    return Array.from(byCategory.entries()).map(([cat, questions]) => (
                      <div key={cat} className="space-y-2">
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="text-xs">{cat}</Badge>
                          <span className="text-xs text-muted-foreground">{questions.length} questions</span>
                        </div>
                        <div className="space-y-2">
                          {questions.map((q: any, i: number) => (
                            <div key={q.questionId ?? i} className="rounded border p-3 text-sm space-y-1">
                              <div className="flex items-start justify-between gap-2">
                                <span className="font-medium">{i + 1}. {q.question}</span>
                                <Badge variant="outline" className="text-[10px] shrink-0">{q.questionType}</Badge>
                              </div>
                              <div className="text-xs text-[color:var(--ink)] dark:text-[color:var(--green)]">
                                Answer: {q.correctAnswer}
                              </div>
                              {q.options && q.options.length > 0 && (
                                <div className="text-xs text-muted-foreground">
                                  Options: {q.options.join(" | ")}
                                </div>
                              )}
                              {q.hint && (
                                <div className="text-xs text-muted-foreground italic">
                                  Hint: {q.hint}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              )}
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>

      {/* Translate SR → DE Dialog */}
      <Dialog open={translateOpen} onOpenChange={(open) => {
        setTranslateOpen(open);
        if (!open) {
          setTranslateConfirm("");
          setTranslateReport(null);
          setTranslateMeta(null);
          setSelectedIssueKeys(new Set());
          setRetryHistory([]);
        }
      }}>
        <DialogContent className="w-[95vw] max-w-[1100px] sm:max-w-[1100px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Translate SR → DE — Unit {selectedUnit}
            </DialogTitle>
            <DialogDescription>
              Generates the German learner-facing content using <strong>Serbian as the primary semantic source</strong>. English serves only as a bridge/reference. Result is written as a <strong>Preview</strong> release; review the DE preview before publishing live.
            </DialogDescription>
          </DialogHeader>

          {/* Info block: explain the trilingual flow + verifier */}
          <div className="rounded border border-[color:var(--line-soft)] dark:border-[color:var(--line-soft)] bg-[color:var(--blue-soft)] dark:bg-[color:var(--blue-soft)] p-3 text-xs space-y-1">
            <div className="font-medium text-[color:var(--ink)] dark:text-[color:var(--blue)]">How this translation works</div>
            <ul className="list-disc pl-4 space-y-0.5 text-[color:var(--ink)] dark:text-[color:var(--blue)]">
              <li><strong>Serbian</strong> (vocabulary, test answers, embedded phrases) is the primary meaning anchor.</li>
              <li><strong>English</strong> is only a bridge reference — if EN and SR disagree, the German follows the Serbian meaning.</li>
              <li>A <strong>SR↔DE verifier</strong> checks semantic alignment after translation and will auto-retry once with feedback for critical issues.</li>
            </ul>
          </div>

          <div className="space-y-4 pt-1">
            {/* Source + Provider selectors */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">EN Source</label>
                <Select value={translateSource} onValueChange={(v) => setTranslateSource(v as any)}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="published">Published EN</SelectItem>
                    <SelectItem value="preview">Preview EN</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">AI Provider</label>
                <Select value={translateProvider} onValueChange={(v) => setTranslateProvider(v as any)}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="gemini">Gemini</SelectItem>
                    <SelectItem value="openai">OpenAI</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Source info */}
            <div className="rounded border bg-muted/30 p-3 text-xs space-y-1.5 min-h-[72px]">
              {translatePreviewInfo === undefined ? (
                <div className="flex items-center gap-2 text-muted-foreground py-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Loading source info...
                </div>
              ) : !(translatePreviewInfo as any)?.sourceEn?.exists ? (
                <div className="text-destructive font-medium">
                  {(translatePreviewInfo as any)?.warnings?.[0] ?? "No eligible EN source found."}
                </div>
              ) : (
                <>
                  <div className="font-medium">
                    Source: {(translatePreviewInfo as any).sourceEn.title}
                    <Badge variant="outline" className="ml-2 text-[10px]">{translateSource}</Badge>
                  </div>
                  <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-0.5">
                    <span>Sections: {((translatePreviewInfo as any).sourceEn.contentSections ?? []).length}</span>
                    <span>Tests: {(translatePreviewInfo as any).sourceEn.tests?.count ?? 0} (v{(translatePreviewInfo as any).sourceEn.tests?.unitVersion ?? 1})</span>
                    <span>Vocab: {(translatePreviewInfo as any).sourceEn.vocabulary?.count ?? 0}</span>
                  </div>
                  {Array.isArray((translatePreviewInfo as any).warnings) && (translatePreviewInfo as any).warnings.length > 0 && (
                    <div className="space-y-0.5">
                      {(translatePreviewInfo as any).warnings.map((w: string, i: number) => (
                        <div key={i} className="text-[color:var(--ink)] dark:text-[color:var(--gold-deep)] flex items-start gap-1">
                          <AlertTriangle className="h-3 w-3 shrink-0 mt-0.5" />
                          {w}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Confirm + Run */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">
                Type <span className="font-mono text-foreground">TRANSLATE UNIT {selectedUnit} SR TO DE</span> to confirm:
              </label>
              <Input
                className="font-mono text-xs h-8"
                placeholder={`TRANSLATE UNIT ${selectedUnit} SR TO DE`}
                value={translateConfirm}
                onChange={(e) => setTranslateConfirm(e.target.value)}
                disabled={translateRunning}
              />
              <Button
                className="w-full"
                disabled={
                  translateRunning ||
                  translateConfirm !== `TRANSLATE UNIT ${selectedUnit} SR TO DE` ||
                  !(translatePreviewInfo as any)?.sourceEn?.exists
                }
                onClick={handleTranslate}
              >
                {translateRunning ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Translating...</>
                ) : (
                  <><Languages className="mr-2 h-4 w-4" />Start Translation</>
                )}
              </Button>
            </div>

            {/* Translation Report */}
            {translateReport && (
              <div className="space-y-3 border-t pt-3">
                <div className="text-sm font-semibold">Translation Report</div>

                {/* Summary row */}
                <div className="rounded border bg-muted/30 p-3 text-xs space-y-1.5">
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
                    <span>
                      Duration:{" "}
                      <span className="font-medium text-foreground">
                        {(translateReport.totalDurationMs / 1000).toFixed(1)}s
                      </span>
                    </span>
                    <span>
                      Steps:{" "}
                      <span className="font-medium text-foreground">{translateReport.stepCount}</span>
                    </span>
                    <span>
                      Input:{" "}
                      <span className="font-medium text-foreground">
                        {translateReport.totalInputTokens.toLocaleString()} tok
                      </span>
                    </span>
                    <span>
                      Output:{" "}
                      <span className="font-medium text-foreground">
                        {translateReport.totalOutputTokens.toLocaleString()} tok
                      </span>
                    </span>
                    {translateReport.totalThinkingTokens > 0 && (
                      <span>
                        Thinking:{" "}
                        <span className="font-medium text-[color:var(--ink)]">
                          {translateReport.totalThinkingTokens.toLocaleString()} tok
                        </span>
                      </span>
                    )}
                    {translateReport.totalCostUsd != null && (
                      <span>
                        Cost:{" "}
                        <span className="font-medium text-foreground">
                          ${translateReport.totalCostUsd.toFixed(4)}
                        </span>
                      </span>
                    )}
                  </div>
                  {(() => {
                    const confirmedCognates = new Set(
                      (translateReport.cognateCandidates ?? []).map((t) => t.trim().toLowerCase())
                    );
                    const partitioned = partitionTranslatorQualityIssues(
                      translateReport.steps.flatMap((s) => s.qualityIssues),
                      savedCognateTerms,
                      confirmedCognates
                    );
                    if (partitioned.other.length === 0 && partitioned.pendingCognate.length === 0) {
                      return (
                    <div className="text-[color:var(--ink)] dark:text-[color:var(--green)] font-medium">
                      No open quality issues.
                    </div>
                      );
                    }
                    if (partitioned.other.length === 0) {
                      return (
                    <div className="text-muted-foreground font-medium">
                      {partitioned.pendingCognate.length} cognate candidate(s) — accept if EN=DE is correct.
                    </div>
                      );
                    }
                    return (
                    <div className="text-[color:var(--ink)] dark:text-[color:var(--gold-deep)] font-medium">
                      {partitioned.other.length} quality issue(s) detected — review before publishing.
                    </div>
                    );
                  })()}
                </div>

                {/* SR <-> DE Verifier block */}
                {translateReport.verifier && (
                  <VerifierReportPanel
                    verifier={translateReport.verifier}
                    selectedKeys={selectedIssueKeys}
                    onToggleKey={toggleIssueKey}
                    onSelectAll={selectAllIssueKeys}
                    onClearSelection={clearAllSelectedIssues}
                    retryTargetReleaseStatus={retryTargetReleaseStatus}
                    onChangeRetryTarget={setRetryTargetReleaseStatus}
                    canTargetPreview={!!translateMeta?.previewUnitVersion}
                    retryRunning={retryRunning}
                    onRunRetry={handleRunRetry}
                    retryHistory={retryHistory}
                    onAcceptCognate={(terms) => void acceptCognateTerms(terms)}
                    cognateAcceptBusy={cognateAcceptBusy}
                    savedCognateTerms={savedCognateTerms}
                    confirmedCognates={
                      new Set((translateReport.cognateCandidates ?? []).map((t) => t.trim().toLowerCase()))
                    }
                  />
                )}

                {/* Quality issues detail (incl. cognate candidates — click to save) */}
                {translateReport.qualityIssueCount > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-foreground">
                      Quality issues — Cognates hier direkt speichern
                    </div>
                    <details className="text-[11px] text-muted-foreground">
                      <summary className="cursor-pointer select-none hover:text-foreground py-0.5">
                        Was sind Cognates?
                      </summary>
                      <p className="mt-0.5 leading-relaxed">
                        Wörter, die im Deutschen (fast) gleich sind wie im Englischen (name→Name, Hotel, Taxi).
                        Trifft das zu, per Button als Cognate speichern; sonst richtig übersetzen (Monday→Montag).
                        Der Button ändert den Text nicht — „Name" muss ggf. großgeschrieben werden.
                      </p>
                    </details>
                    {translateReport.steps
                      .filter((s) => s.qualityIssues.length > 0)
                      .map((s, i) => (
                        <div
                          key={i}
                          className="text-xs bg-[color:var(--gold-soft)] dark:bg-[color:var(--gold-soft)] border border-[color:var(--line-soft)] dark:border-[color:var(--line-soft)] rounded p-2 space-y-1"
                        >
                          <div className="font-medium text-[color:var(--ink)] dark:text-[color:var(--gold-deep)] font-mono">
                            {s.step}
                          </div>
                          {s.qualityIssues.map((issue, j) => {
                            const terms = confirmedCognateTermsInIssue(
                              issue,
                              new Set((translateReport.cognateCandidates ?? []).map((t) => t.trim().toLowerCase()))
                            );
                            const already =
                              terms.length > 0 && terms.every((t) => savedCognateTerms.has(t));
                            return (
                              <div
                                key={j}
                                className="text-[color:var(--ink)] dark:text-[color:var(--gold-deep)] flex items-start gap-2"
                              >
                                <AlertTriangle className="h-3 w-3 shrink-0 mt-0.5" />
                                <div className="flex-1 min-w-0 space-y-1">
                                  <div>{issue}</div>
                                  {terms.length > 0 && (
                                    <Button
                                      size="sm"
                                      variant="secondary"
                                      className="h-7 text-[11px]"
                                      disabled={cognateAcceptBusy || already}
                                      onClick={() => void acceptCognateTerms(terms)}
                                    >
                                      {already
                                        ? `Gespeichert: ${terms.join(", ")}`
                                        : `Als Cognate speichern: ${terms.join(", ")}`}
                                    </Button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ))}
                  </div>
                )}

                {/* Per-step breakdown */}
                <details className="text-xs">
                  <summary className="cursor-pointer select-none text-muted-foreground hover:text-foreground py-0.5">
                    Step breakdown ({translateReport.stepCount} steps)
                  </summary>
                  <div className="mt-2 space-y-0">
                    {translateReport.steps.map((s, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-2 py-1 border-b last:border-0 text-muted-foreground"
                      >
                        <span className="font-mono w-40 shrink-0 truncate text-foreground" title={s.step}>
                          {s.step}
                        </span>
                        <span className="w-12 text-right shrink-0">
                          {(s.durationMs / 1000).toFixed(1)}s
                        </span>
                        <span className="w-16 text-right shrink-0">
                          {(s.totalTokens ?? 0).toLocaleString()} tok
                        </span>
                        {s.thinkingTokens != null && s.thinkingTokens > 0 ? (
                          <span className="text-[color:var(--ink)] w-20 text-right shrink-0">
                            {s.thinkingTokens.toLocaleString()} think
                          </span>
                        ) : (
                          <span className="w-20 shrink-0" />
                        )}
                        {s.qualityIssues.length > 0 && (
                          <AlertTriangle className="h-3 w-3 text-[color:var(--ink)] shrink-0" />
                        )}
                      </div>
                    ))}
                  </div>
                </details>

                <Button
                  variant="outline"
                  className="w-full h-8 text-xs"
                  onClick={() => { setTranslateReport(null); setTranslateOpen(false); }}
                >
                  Close Report
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* EN / DE Diff Dialog */}
      <Dialog open={diffOpen} onOpenChange={setDiffOpen}>
        <DialogContent className="w-[98vw] max-w-[98vw] sm:w-[95vw] sm:max-w-[95vw] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>EN / DE Comparison — Unit {selectedUnit}</DialogTitle>
            <DialogDescription>Side-by-side rendered content for both language versions.</DialogDescription>
          </DialogHeader>
          <DiffView detailEn={detailEn} detailDe={detailDe} />
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={cognateAcceptPrompt !== null}
        onOpenChange={(open) => {
          if (!open && !cognateAcceptBusy) setCognateAcceptPrompt(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Quality Guard: EN = DE Cognate?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>
                  Die DE-Vorschau ist bereits geschrieben. Wenn diese Wörter im Deutschen
                  korrekt gleich bleiben (z. B. park, hotel), merken — ohne neuen Lauf.
                </p>
                <ul className="list-disc pl-5 font-mono text-foreground">
                  {(cognateAcceptPrompt?.terms ?? []).map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cognateAcceptBusy}>Abbrechen</AlertDialogCancel>
            <AlertDialogAction
              disabled={cognateAcceptBusy}
              onClick={(e) => {
                e.preventDefault();
                void handleAcceptCognatesAndRetryTranslate();
              }}
            >
              {cognateAcceptBusy ? "Speichert…" : "Passt so — merken"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
// InlineDetailCard — rendered inside a <td colSpan> below the selected row
// ---------------------------------------------------------------------------

interface InlineDetailCardProps {
  selectedOverview: UnitOverview;
  detailLang: string;
  setDetailLang: (lang: string) => void;
  availableLangs: string[];
  detailEn: any;
  detailDe: any;
  promoteConfirm: string;
  setPromoteConfirm: (v: string) => void;
  offlineConfirm: string;
  setOfflineConfirm: (v: string) => void;
  publishMode: "update" | "replace";
  setPublishMode: (v: "update" | "replace") => void;
  unitOfflineConfirm: string;
  setUnitOfflineConfirm: (v: string) => void;
  unitDeleteConfirm: string;
  setUnitDeleteConfirm: (v: string) => void;
  running: boolean;
  onPromote: (unitNumber: number, language: string, mode: "update" | "replace") => void;
  onOffline: (unitNumber: number, language: string) => void;
  onSetUnitOffline: (unitNumber: number, goOffline: boolean) => void;
  onDeleteUnitFull: (unitNumber: number) => void;
  onOpenPreview: (section: { contentType: string; content: string; tests?: any[] }) => void;
  onOpenDiff: () => void;
  onOpenTranslate: (source: "published" | "preview") => void;
  recentTranslationInfo: string | null;
  unitDeletionJob: any;
  previewInfo: { draftId: string; previewState: PreviewCreationStateShape } | null;
}

// Dry-run preview of what an update-publish would remove (reconcile). Rendered
// as its own component so the read-only query hook stays legal inside the
// per-language publish panel. Only meaningful for update mode / EN.
function PublishRemovalsPreview({
  unitNumber,
  language,
}: {
  unitNumber: number;
  language: string;
}) {
  const data = useQuery(api.contentStudio.previewPublishRemovals, {
    unitNumber,
    language,
  });

  if (!data || !data.hasPreview) return null;

  if (data.removals.length === 0) {
    return (
      <div className="flex items-start gap-1.5 text-xs text-muted-foreground bg-muted/50 rounded p-2">
        <span>No vocabulary will be removed by this update.</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5 text-xs text-[color:var(--ink)] bg-[color:var(--gold-soft)] rounded p-2">
      <div className="flex items-center gap-1.5 font-medium">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        <span>
          {data.removals.length} vocabulary{" "}
          {data.removals.length === 1 ? "entry" : "entries"} will be removed
        </span>
      </div>
      <p className="text-[11px] text-muted-foreground">
        These words are no longer in the preview. They get archived and their
        per-word progress is cleared. Total XP stays untouched.
      </p>
      <ul className="max-h-32 overflow-auto space-y-0.5 font-mono text-[11px]">
        {data.removals.map((r: { _id: string; serbian: string; en?: string; progressRows: number }) => (
          <li key={r._id} className="flex justify-between gap-2">
            <span className="truncate">
              {r.serbian}
              {r.en ? ` \u2014 ${r.en}` : ""}
            </span>
            {r.progressRows > 0 && (
              <span className="shrink-0 text-muted-foreground">
                {r.progressRows} progress
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

// Human-readable labels for unitDeletionRuns.phase (see processUnitDeletionBatch).
const DELETION_PHASE_LABELS: Record<string, string> = {
  unitMetadata: "Metadaten",
  unitContent: "Inhalte",
  unitInteractiveTests: "Interaktive Tests",
  courseVocabulary: "Vokabeln",
  unitContentAudio: "Audio-Cache",
  exerciseQuestionProgress: "Uebungs-Fortschritt (Fragen)",
  questionProgress: "Test-Fortschritt (Fragen)",
  exerciseResults: "Uebungsergebnisse",
  exerciseCompletions: "Uebungs-Abschluesse",
  quizProgress: "Vokabel-Quiz-Fortschritt",
  userProgress: "User-Fortschritt (Unit-Zuordnung)",
  done: "Abgeschlossen",
};

function totalDeletionRowsDeleted(counts: Record<string, number>): number {
  return Object.entries(counts)
    .filter(([key]) => key !== "userProgressScanned")
    .reduce((sum, [, value]) => sum + (value ?? 0), 0);
}

function InlineDetailCard({
  selectedOverview,
  detailLang,
  setDetailLang,
  availableLangs,
  detailEn,
  detailDe,
  promoteConfirm,
  setPromoteConfirm,
  offlineConfirm,
  setOfflineConfirm,
  publishMode,
  setPublishMode,
  unitOfflineConfirm,
  setUnitOfflineConfirm,
  unitDeleteConfirm,
  setUnitDeleteConfirm,
  running,
  onPromote,
  onOffline,
  onSetUnitOffline,
  onDeleteUnitFull,
  onOpenPreview,
  onOpenDiff,
  onOpenTranslate,
  recentTranslationInfo,
  unitDeletionJob,
  previewInfo,
}: InlineDetailCardProps) {

  return (
    <Card className="border-0 rounded-none shadow-none bg-muted/30">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base">
            Unit {selectedOverview.unitNumber}: {selectedOverview.versions[detailLang]?.title ?? selectedOverview.versions.en?.title ?? ""}
            {selectedOverview.moduleName && (
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                {selectedOverview.moduleName}
              </span>
            )}
          </CardTitle>
          <div className="flex items-center gap-2">
            {availableLangs.length >= 2 && (
              <Button variant="ghost" size="sm" onClick={onOpenDiff}>
                EN / DE Diff
              </Button>
            )}
            {selectedOverview.versions.en && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const enVersion = selectedOverview.versions.en;
                  onOpenTranslate(enVersion?.releaseStatus === "preview" ? "preview" : "published");
                }}
              >
                <Languages className="mr-1 h-3.5 w-3.5" />
                Translate SR → DE
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                window.open(`/unit/${selectedOverview.unitNumber}?lang=${detailLang}`, "_blank");
              }}
            >
              <ExternalLink className="mr-1 h-3.5 w-3.5" />
              Open in App
            </Button>
          </div>
        </div>
      </CardHeader>

      {previewInfo && (
        <div className="mx-6 mb-3">
          <PreviewStatusBanner
            draftId={previewInfo.draftId}
            previewState={previewInfo.previewState}
            className="rounded-md border border-b"
          />
        </div>
      )}

      {selectedOverview.deTranslationStale && (
        <div className="mx-6 mb-2 flex items-center justify-between gap-2 rounded border border-[color:var(--line-soft)] bg-[color:var(--gold-soft)] px-3 py-2 text-sm text-[color:var(--ink)]">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2 w-2 rounded-full bg-[color:var(--gold-deep)]" />
            <span>EN content has been updated since the last DE translation.</span>
          </div>
          {selectedOverview.versions.en && (
            <Button
              variant="outline"
              size="sm"
              className="border-[color:var(--line-soft)] text-[color:var(--ink)] hover:bg-[color:var(--gold-soft)] shrink-0"
              onClick={() => {
                const enVersion = selectedOverview.versions.en;
                onOpenTranslate(enVersion?.releaseStatus === "preview" ? "preview" : "published");
              }}
            >
              <Languages className="mr-1 h-3.5 w-3.5" />
              Update DE
            </Button>
          )}
        </div>
      )}

      {recentTranslationInfo && (
        <div className="mx-6 mb-2 flex items-center gap-2 rounded border border-[color:var(--line-soft)] bg-[color:var(--green-soft)] px-3 py-2 text-sm text-[color:var(--ink)]">
          <span className="inline-block h-2 w-2 rounded-full bg-[color:var(--green)] animate-pulse" />
          <span>DE translation completed <strong>{recentTranslationInfo}</strong></span>
        </div>
      )}

      <CardContent>
        <Tabs value={detailLang} onValueChange={(v) => setDetailLang(v)}>
          <TabsList className="mb-4">
            {availableLangs.map((lang) => (
              <TabsTrigger key={lang} value={lang} className="gap-1.5">
                {langFlag(lang)}
                {selectedOverview.versions[lang] && (
                  <span className="ml-1">
                    {statusBadge(
                      selectedOverview.versions[lang].releaseStatus,
                      selectedOverview.versions[lang].isOffline
                    )}
                  </span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>

          {availableLangs.map((lang) => {
            const langDetail = lang === "de" ? detailDe : detailEn;
            const langVersion = selectedOverview.versions[lang];
            if (!langVersion) return null;

            return (
              <TabsContent key={lang} value={lang} className="mt-0">
                <div className="flex items-center justify-between rounded border p-3 mb-4">
                  <div className="flex items-center gap-6">
                    <div>
                      <div className="font-medium">{langVersion.title}</div>
                      {langVersion.description && (
                        <div className="text-sm text-muted-foreground">{langVersion.description}</div>
                      )}
                    </div>
                    <div className="flex gap-4 text-xs text-muted-foreground">
                      <span>{langVersion.sectionCount} sections</span>
                      <span>{langVersion.testCount} tests</span>
                      <span>{langVersion.vocabCount} vocab</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {statusBadge(langVersion.releaseStatus, langVersion.isOffline)}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        window.open(`/unit/${selectedOverview.unitNumber}?lang=${lang}`, "_blank");
                      }}
                    >
                      <ExternalLink className="mr-1 h-3.5 w-3.5" />
                      Preview
                    </Button>
                  </div>
                </div>

                {langDetail ? (
                  <div className="space-y-4">
                    <div>
                      <h4 className="text-sm font-medium mb-2">Content Sections</h4>
                      {langDetail.sections.length === 0 ? (
                        <div className="text-sm text-muted-foreground">No content sections.</div>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                          {langDetail.sections.map((s: any) => (
                            <div
                              key={s.contentType}
                              className="flex flex-col items-center justify-center rounded border px-3 py-2 text-sm cursor-pointer hover:bg-accent/50 transition-colors"
                              onClick={() => {
                                onOpenPreview({
                                  ...s,
                                  tests: s.contentType === "testIntroduction" ? langDetail.tests : undefined,
                                });
                              }}
                            >
                              <Eye className="h-3.5 w-3.5 text-muted-foreground mb-1" />
                              <span className="font-mono text-xs">{s.contentType}</span>
                              <span className="text-[10px] text-muted-foreground">
                                {s.content.length.toLocaleString()} chars
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <h4 className="text-sm font-medium mb-2">Tests</h4>
                        {langDetail.testCategories && langDetail.testCategories.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {langDetail.testCategories.map((tc: any) => (
                              <Badge key={tc.category} variant="outline" className="text-xs">
                                {tc.category}: {tc.count}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <div className="text-sm text-muted-foreground">No tests.</div>
                        )}
                      </div>
                      <div>
                        <h4 className="text-sm font-medium mb-2">Vocabulary</h4>
                        <div className="text-sm text-muted-foreground">
                          {langDetail.vocabulary.length} words
                          {langDetail.vocabulary.length > 0 && (
                            <span className="ml-1">
                              (e.g. {langDetail.vocabulary.slice(0, 3).map((v: any) => v.serbian).join(", ")}
                              {langDetail.vocabulary.length > 3 ? "..." : ""})
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {langVersion.releaseStatus !== "preview" && (
                      <>
                        <Separator />
                        <div className="space-y-3">
                          {langVersion.isOffline ? (
                            <div className="rounded border border-[color:var(--line-soft)] bg-[color:var(--green-soft)] p-4 space-y-3">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2 text-sm font-medium">
                                  <Wifi className="h-4 w-4 text-[color:var(--ink)]" />
                                  Unit wieder online schalten
                                </div>
                                <Badge className="bg-[color:var(--green-soft)] px-2 py-0.5 text-[color:var(--ink)] hover:bg-[color:var(--green-soft)] text-[10px]">Reversibel</Badge>
                              </div>
                              <p className="text-xs text-muted-foreground">
                                Unit {selectedOverview.unitNumber} ist derzeit <strong>offline</strong> und fuer Nutzer nicht sichtbar. Alle Daten sind intakt.
                                Dieses Schalten gilt fuer <strong>alle Sprachversionen</strong> der Unit.
                              </p>
                              <Input
                                placeholder={`Eingabe: ONLINE UNIT ${selectedOverview.unitNumber}`}
                                value={unitOfflineConfirm}
                                onChange={(e) => setUnitOfflineConfirm(e.target.value)}
                                className="font-mono text-xs h-8"
                              />
                              <Button
                                size="sm"
                                className="bg-[color:var(--green-soft)] text-[color:var(--ink)] hover:bg-[color:var(--green-soft)]"
                                disabled={running || unitOfflineConfirm !== `ONLINE UNIT ${selectedOverview.unitNumber}`}
                                onClick={() => onSetUnitOffline(selectedOverview.unitNumber, false)}
                              >
                                {running ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Wifi className="mr-1 h-3.5 w-3.5" />}
                                Online schalten
                              </Button>
                            </div>
                          ) : (
                            <div className="rounded border border-[color:var(--line-soft)] bg-[color:var(--gold-soft)] p-4 space-y-3">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2 text-sm font-medium">
                                  <WifiOff className="h-4 w-4 text-[color:var(--ink)]" />
                                  Unit offline schalten
                                </div>
                                <Badge className="bg-[color:var(--gold-soft)] px-2 py-0.5 text-[color:var(--ink)] hover:bg-[color:var(--gold-soft)] text-[10px]">Reversibel</Badge>
                              </div>
                              <p className="text-xs text-muted-foreground">
                                Die Unit wird fuer alle Nutzer ausgeblendet. Alle Daten bleiben erhalten und der Schritt ist jederzeit rueckgaengig zu machen.
                                Dieses Schalten gilt fuer <strong>alle Sprachversionen</strong> der Unit.
                              </p>
                              <Input
                                placeholder={`Eingabe: OFFLINE UNIT ${selectedOverview.unitNumber}`}
                                value={unitOfflineConfirm}
                                onChange={(e) => setUnitOfflineConfirm(e.target.value)}
                                className="font-mono text-xs h-8"
                              />
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-[color:var(--line-soft)] text-[color:var(--ink)] hover:bg-[color:var(--gold-soft)]"
                                disabled={running || unitOfflineConfirm !== `OFFLINE UNIT ${selectedOverview.unitNumber}`}
                                onClick={() => onSetUnitOffline(selectedOverview.unitNumber, true)}
                              >
                                {running ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <WifiOff className="mr-1 h-3.5 w-3.5" />}
                                Offline schalten
                              </Button>
                            </div>
                          )}

                          <Accordion type="single" collapsible className="w-full">
                            <AccordionItem value="danger-delete" className="border-destructive/40">
                              <AccordionTrigger className="text-sm font-medium text-destructive hover:text-destructive px-4 py-3 rounded-t border border-destructive/30 bg-destructive/5 hover:no-underline hover:bg-destructive/10">
                                <div className="flex items-center gap-2">
                                  <AlertTriangle className="h-4 w-4" />
                                  Danger Zone — Unit vollstaendig loeschen
                                </div>
                              </AccordionTrigger>
                              <AccordionContent className="border border-t-0 border-destructive/30 bg-destructive/5 rounded-b px-4 py-4">
                                <div className="space-y-3">
                                  <div className="flex items-center gap-2">
                                    <Badge variant="destructive" className="text-[10px]">Nicht rueckgaengig zu machen</Badge>
                                  </div>
                                  <p className="text-xs text-destructive font-medium">
                                    Loescht alle Inhalte, Vokabeln, Tests UND den User-Fortschritt aller Nutzer dieser Unit unwiderruflich. Drafts bleiben erhalten.
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    Empfehlung: Unit zuerst offline schalten, bevor sie geloescht wird. Diese Aktion kann nicht rueckgaengig gemacht werden.
                                  </p>
                                  {unitDeletionJob?.status === "running" ? (
                                    <div className="space-y-1.5 rounded border border-destructive/40 bg-destructive/10 p-3">
                                      <div className="flex items-center gap-2 text-xs font-medium text-destructive">
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        Loeschung laeuft — Schritt: {DELETION_PHASE_LABELS[unitDeletionJob.phase] ?? unitDeletionJob.phase}
                                      </div>
                                      <p className="text-[11px] text-muted-foreground font-mono">
                                        {totalDeletionRowsDeleted(unitDeletionJob.counts)} Zeilen bisher geloescht
                                        {unitDeletionJob.counts.userProgressScanned > 0 && (
                                          <> &middot; {unitDeletionJob.counts.userProgressScanned} User-Datensaetze geprueft</>
                                        )}
                                      </p>
                                    </div>
                                  ) : (
                                    <>
                                      {unitDeletionJob?.status === "failed" && (
                                        <div className="rounded border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">
                                          Letzter Loeschversuch fehlgeschlagen: {unitDeletionJob.error ?? "Unbekannter Fehler"}. Ein erneuter Versuch ist moeglich.
                                        </div>
                                      )}
                                      <Input
                                        placeholder={`Eingabe: DELETE UNIT ${selectedOverview.unitNumber}`}
                                        value={unitDeleteConfirm}
                                        onChange={(e) => setUnitDeleteConfirm(e.target.value)}
                                        className="font-mono text-xs h-8 border-destructive/40 focus-visible:ring-destructive/40"
                                      />
                                      <Button
                                        variant="destructive"
                                        size="sm"
                                        disabled={running || unitDeleteConfirm !== `DELETE UNIT ${selectedOverview.unitNumber}`}
                                        onClick={() => onDeleteUnitFull(selectedOverview.unitNumber)}
                                      >
                                        {running ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Trash2 className="mr-1 h-3.5 w-3.5" />}
                                        Unit vollstaendig loeschen
                                      </Button>
                                    </>
                                  )}
                                </div>
                              </AccordionContent>
                            </AccordionItem>
                          </Accordion>
                        </div>
                      </>
                    )}

                    {langVersion.releaseStatus === "preview" && (() => {
                      const confirmStr = publishMode === "replace"
                        ? `REPLACE ${lang.toUpperCase()} UNIT ${selectedOverview.unitNumber}`
                        : `PUBLISH ${lang.toUpperCase()} UNIT ${selectedOverview.unitNumber}`;
                      return (
                        <>
                          <Separator />
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div className="rounded border border-[color:var(--line-soft)] bg-[color:var(--gold-soft)] p-3 space-y-2">
                              <div className="flex items-center gap-2 text-sm font-medium">
                                <ArrowUpCircle className="h-4 w-4 text-[color:var(--ink)]" />
                                Publish {langFlag(lang)} Preview
                              </div>

                              <div className="space-y-1">
                                <label className="text-xs font-medium text-muted-foreground">Publish Mode</label>
                                <Select value={publishMode} onValueChange={(v) => { setPublishMode(v as any); setPromoteConfirm(""); }}>
                                  <SelectTrigger className="h-8 text-xs">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="update">Update — keeps user progress (recommended)</SelectItem>
                                    <SelectItem value="replace">Replace — resets user progress for this unit</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>

                              {publishMode === "update" && (
                                <div className="flex items-start gap-1.5 text-xs text-muted-foreground bg-muted/50 rounded p-2">
                                  <span>
                                    Update promotes the preview to published and <strong>preserves vocabulary mastery</strong> by remapping progress to the new content. Exercise progress (by question ID) is also preserved.
                                  </span>
                                </div>
                              )}

                              {publishMode === "update" && (
                                <PublishRemovalsPreview
                                  unitNumber={selectedOverview.unitNumber}
                                  language={lang}
                                />
                              )}

                              {publishMode === "replace" && (
                                <div className="flex items-start gap-1.5 text-xs text-[color:var(--ink)] bg-[color:var(--gold-soft)] rounded p-2">
                                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                                  <span>Replace mode will archive old content and <strong>reset all user progress</strong> (XP, mastery) for this unit.</span>
                                </div>
                              )}

                              <p className="text-xs text-muted-foreground">
                                {publishMode === "update"
                                  ? "Promotes this preview to published. Existing user progress is preserved."
                                  : "Replaces all published content with this preview. User progress will be reset."
                                }
                              </p>
                              <Input
                                placeholder={`Type: ${confirmStr}`}
                                value={promoteConfirm}
                                onChange={(e) => setPromoteConfirm(e.target.value)}
                                className="font-mono text-xs h-8"
                              />
                              <Button
                                size="sm"
                                disabled={running || promoteConfirm !== confirmStr}
                                onClick={() => onPromote(selectedOverview.unitNumber, lang, publishMode)}
                              >
                                {running ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <ArrowUpCircle className="mr-1 h-3.5 w-3.5" />}
                                {publishMode === "replace" ? "Replace & Publish" : "Publish"}
                              </Button>
                            </div>

                            <div className="rounded border border-destructive/30 bg-destructive/5 p-3 space-y-2">
                              <div className="flex items-center gap-2 text-sm font-medium">
                                <XCircle className="h-4 w-4 text-destructive" />
                                Take {langFlag(lang)} Preview Offline
                              </div>
                              <p className="text-xs text-muted-foreground">
                                Removes this preview. The content will no longer be visible.
                              </p>
                              <Input
                                placeholder={`Type: OFFLINE ${lang.toUpperCase()} PREVIEW UNIT ${selectedOverview.unitNumber}`}
                                value={offlineConfirm}
                                onChange={(e) => setOfflineConfirm(e.target.value)}
                                className="font-mono text-xs h-8"
                              />
                              <Button
                                variant="destructive"
                                size="sm"
                                disabled={
                                  running ||
                                  offlineConfirm !==
                                    `OFFLINE ${lang.toUpperCase()} PREVIEW UNIT ${selectedOverview.unitNumber}`
                                }
                                onClick={() => onOffline(selectedOverview.unitNumber, lang)}
                              >
                                {running ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <XCircle className="mr-1 h-3.5 w-3.5" />}
                                Take Offline
                              </Button>
                            </div>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-muted-foreground py-4">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading detail...
                  </div>
                )}
              </TabsContent>
            );
          })}
        </Tabs>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Diff sub-component (side-by-side rendered markdown)
// ---------------------------------------------------------------------------
function DiffView({
  detailEn,
  detailDe,
}: {
  detailEn: any;
  detailDe: any;
}) {
  const [sectionType, setSectionType] = useState<string>("overview");

  // Collect all section types from both, plus synthetic "tests" and "vocabulary" tabs.
  const sectionTypes = useMemo(() => {
    const set = new Set<string>();
    for (const s of detailEn?.sections ?? []) set.add(s.contentType);
    for (const s of detailDe?.sections ?? []) set.add(s.contentType);
    const order = ["overview", "grammar", "phrases", "dialogues", "vocabulary", "testIntroduction"];
    const sorted = Array.from(set).sort((a, b) => order.indexOf(a) - order.indexOf(b));
    // Add synthetic tabs for tests and vocabulary data
    const hasTests = (detailEn?.tests?.length ?? 0) > 0 || (detailDe?.tests?.length ?? 0) > 0;
    const hasVocab = (detailEn?.vocabulary?.length ?? 0) > 0 || (detailDe?.vocabulary?.length ?? 0) > 0;
    if (hasTests) sorted.push("__tests__");
    if (hasVocab) sorted.push("__vocabulary__");
    return sorted;
  }, [detailEn, detailDe]);

  const enSection = detailEn?.sections?.find((s: any) => s.contentType === sectionType);
  const deSection = detailDe?.sections?.find((s: any) => s.contentType === sectionType);

  if (!detailEn && !detailDe) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin mr-2" />
        Loading content...
      </div>
    );
  }

  // Synthetic tab: Tests side-by-side
  if (sectionType === "__tests__") {
    const enTests: any[] = detailEn?.tests ?? [];
    const deTests: any[] = detailDe?.tests ?? [];
    return (
      <div className="flex flex-col gap-3">
        <DiffTabBar sectionTypes={sectionTypes} current={sectionType} onChange={setSectionType} />
        <div className="grid grid-cols-2 gap-4">
          <DiffTestColumn label="EN" tests={enTests} />
          <DiffTestColumn label="DE" tests={deTests} />
        </div>
      </div>
    );
  }

  // Synthetic tab: Vocabulary side-by-side
  if (sectionType === "__vocabulary__") {
    const enVocab: any[] = detailEn?.vocabulary ?? [];
    const deVocab: any[] = detailDe?.vocabulary ?? [];
    return (
      <div className="flex flex-col gap-3">
        <DiffTabBar sectionTypes={sectionTypes} current={sectionType} onChange={setSectionType} />
        <div className="grid grid-cols-2 gap-4">
          <DiffVocabColumn label="EN" vocabulary={enVocab} />
          <DiffVocabColumn label="DE" vocabulary={deVocab} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <DiffTabBar sectionTypes={sectionTypes} current={sectionType} onChange={setSectionType} />
      <div className="grid grid-cols-2 gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Badge>EN</Badge>
            <span className="text-xs text-muted-foreground">
              {enSection ? `${enSection.content.length.toLocaleString()} chars` : "not available"}
            </span>
          </div>
          <div className="rounded border p-3">
            {enSection ? (
              <MarkdownContent content={enSection.content} />
            ) : (
              <div className="text-sm text-muted-foreground py-4 text-center">
                No EN content for this section.
              </div>
            )}
          </div>
        </div>
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="secondary">DE</Badge>
            <span className="text-xs text-muted-foreground">
              {deSection ? `${deSection.content.length.toLocaleString()} chars` : "not available"}
            </span>
          </div>
          <div className="rounded border p-3">
            {deSection ? (
              <MarkdownContent content={deSection.content} />
            ) : (
              <div className="text-sm text-muted-foreground py-4 text-center">
                No DE content for this section.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// DiffView sub-components
// ---------------------------------------------------------------------------

/** Shared tab bar for the DiffView */
function DiffTabBar({ sectionTypes, current, onChange }: { sectionTypes: string[]; current: string; onChange: (v: string) => void }) {
  const label = (st: string) => {
    if (st === "__tests__") return "Tests";
    if (st === "__vocabulary__") return "Vocabulary";
    return st;
  };
  return (
    <div className="flex flex-wrap gap-1.5">
      {sectionTypes.map((st) => (
        <Button
          key={st}
          variant={current === st ? "default" : "outline"}
          size="sm"
          className="text-xs h-7"
          onClick={() => onChange(st)}
        >
          {label(st)}
        </Button>
      ))}
    </div>
  );
}

/** Renders a column of test questions for the DiffView */
function DiffTestColumn({ label, tests }: { label: string; tests: any[] }) {
  // Group by category
  const byCategory = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const t of tests) {
      const cat = t.category || "uncategorized";
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat)!.push(t);
    }
    return map;
  }, [tests]);

  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <Badge variant={label === "EN" ? "default" : "secondary"}>{label}</Badge>
        <span className="text-xs text-muted-foreground">{tests.length} questions</span>
      </div>
      <div className="rounded border p-3">
        {tests.length === 0 ? (
          <div className="text-sm text-muted-foreground py-4 text-center">
            No {label} tests available.
          </div>
        ) : (
          <div className="space-y-4">
            {Array.from(byCategory.entries()).map(([cat, questions]) => (
              <div key={cat} className="space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs">{cat}</Badge>
                  <span className="text-xs text-muted-foreground">{questions.length} questions</span>
                </div>
                <div className="space-y-2">
                  {questions.map((q: any, i: number) => (
                    <div key={q.questionId ?? i} className="rounded border p-2.5 text-sm space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-medium text-xs">{i + 1}. {q.question}</span>
                        <Badge variant="outline" className="text-[10px] shrink-0">{q.questionType}</Badge>
                      </div>
                      <div className="text-xs text-[color:var(--ink)] dark:text-[color:var(--green)]">
                        Answer: {q.correctAnswer}
                      </div>
                      {q.options && q.options.length > 0 && (
                        <div className="text-xs text-muted-foreground">
                          Options: {q.options.join(" | ")}
                        </div>
                      )}
                      {q.hint && (
                        <div className="text-xs text-muted-foreground italic">Hint: {q.hint}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Renders a column of vocabulary for the DiffView */
function DiffVocabColumn({ label, vocabulary }: { label: string; vocabulary: any[] }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <Badge variant={label === "EN" ? "default" : "secondary"}>{label}</Badge>
        <span className="text-xs text-muted-foreground">{vocabulary.length} words</span>
      </div>
      <div className="rounded border p-3">
        {vocabulary.length === 0 ? (
          <div className="text-sm text-muted-foreground py-4 text-center">
            No {label} vocabulary available.
          </div>
        ) : (
          <div className="space-y-1">
            {vocabulary.map((v: any, i: number) => (
              <div key={v.serbian ?? i} className="flex items-baseline gap-2 text-sm py-0.5 border-b border-muted/50 last:border-0">
                <span className="font-medium">{v.serbian}</span>
                <span className="text-muted-foreground">{v.translation}</span>
                {v.alternatives && <span className="text-xs text-muted-foreground italic">({v.alternatives})</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// SR <-> DE Verifier report panel
// ---------------------------------------------------------------------------

function VerifierReportPanel({
  verifier,
  selectedKeys,
  onToggleKey,
  onSelectAll,
  onClearSelection,
  retryTargetReleaseStatus,
  onChangeRetryTarget,
  canTargetPreview,
  retryRunning,
  onRunRetry,
  retryHistory,
  onAcceptCognate,
  cognateAcceptBusy,
  savedCognateTerms,
  confirmedCognates,
}: {
  verifier: {
    pass1: VerifierReportClient;
    pass2: VerifierReportClient | null;
    retryAttempted: boolean;
    finalCriticalCount: number;
    finalWarningCount: number;
  };
  selectedKeys: Set<string>;
  onToggleKey: (key: string) => void;
  onSelectAll: (keys: string[]) => void;
  onClearSelection: () => void;
  retryTargetReleaseStatus: "preview" | "published";
  onChangeRetryTarget: (v: "preview" | "published") => void;
  canTargetPreview: boolean;
  retryRunning: boolean;
  onRunRetry: () => void;
  retryHistory: Array<{ retriedKeys: string[]; timestamp: number }>;
  onAcceptCognate: (terms: string[]) => void;
  cognateAcceptBusy: boolean;
  savedCognateTerms: Set<string>;
  confirmedCognates: Set<string>;
}) {
  const { pass1, retryAttempted } = verifier;

  const finalCriticals = pass1.criticals;
  const allWarnings = pass1.warnings;
  const allInfos = pass1.infos;
  const finalCriticalCount = finalCriticals.length;
  const finalWarningCount = allWarnings.length;

  const allRetryableKeys = [
    ...finalCriticals.map((i) => i.itemKey),
    ...allWarnings.map((i) => i.itemKey),
  ];
  const dedupRetryableKeys = Array.from(new Set(allRetryableKeys));
  const anySelected = selectedKeys.size > 0;

  const hasError = !!pass1.error;
  const allGreen =
    !hasError &&
    finalCriticalCount === 0 &&
    finalWarningCount === 0 &&
    pass1.itemsChecked > 0;

  return (
    <div className="rounded border bg-muted/30 p-3 text-xs space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-foreground">SR → DE Verifier</span>
        {hasError ? (
          <Badge variant="outline" className="text-[color:var(--ink)] border-[color:var(--line-soft)]">
            Verifier error
          </Badge>
        ) : allGreen ? (
          <Badge variant="outline" className="text-[color:var(--ink)] border-[color:var(--line-soft)]">
            All checks passed
          </Badge>
        ) : (
          <>
            {finalCriticalCount > 0 && (
              <Badge variant="destructive">{finalCriticalCount} critical</Badge>
            )}
            {finalWarningCount > 0 && (
              <Badge variant="outline" className="text-[color:var(--ink)] border-[color:var(--line-soft)]">
                {finalWarningCount} warning
              </Badge>
            )}
            {finalCriticalCount === 0 && finalWarningCount === 0 && (
              <Badge variant="outline" className="text-[color:var(--ink)] border-[color:var(--line-soft)]">
                No issues
              </Badge>
            )}
          </>
        )}
        <span className="text-muted-foreground">
          Checked {pass1.itemsChecked} item(s)
        </span>
      </div>

      {pass1.error && (
        <div className="text-[color:var(--ink)] dark:text-[color:var(--gold-deep)]">
          Verifier run failed: {shortVerifierErrorMessage(pass1.error)}
        </div>
      )}

      {retryAttempted && (
        <div className="text-muted-foreground">
          A repair pass ran before this check. Every finding below is from the saved text.
        </div>
      )}

      {retryHistory.length > 0 && (
        <div className="text-[11px] text-muted-foreground">
          Manual retry rounds so far: {retryHistory.length} (last retried{" "}
          {retryHistory[retryHistory.length - 1]?.retriedKeys.length ?? 0} item(s))
        </div>
      )}

      {finalCriticals.length > 0 && (
        <VerifierIssueList
          title="Critical issues"
          issues={finalCriticals}
          tone="critical"
          selectedKeys={selectedKeys}
          onToggleKey={onToggleKey}
          onAcceptCognate={onAcceptCognate}
          cognateAcceptBusy={cognateAcceptBusy}
          savedCognateTerms={savedCognateTerms}
          confirmedCognates={confirmedCognates}
        />
      )}
      {allWarnings.length > 0 && (
        <VerifierIssueList
          title="Warnings"
          issues={allWarnings}
          tone="warning"
          selectedKeys={selectedKeys}
          onToggleKey={onToggleKey}
          onAcceptCognate={onAcceptCognate}
          cognateAcceptBusy={cognateAcceptBusy}
          savedCognateTerms={savedCognateTerms}
          confirmedCognates={confirmedCognates}
        />
      )}
      {allInfos.length > 0 && (
        <VerifierIssueList
          title="Info"
          issues={allInfos}
          tone="info"
          defaultOpen={false}
          selectable={false}
          selectedKeys={selectedKeys}
          onToggleKey={onToggleKey}
          onAcceptCognate={onAcceptCognate}
          cognateAcceptBusy={cognateAcceptBusy}
          savedCognateTerms={savedCognateTerms}
          confirmedCognates={confirmedCognates}
        />
      )}

      {/* Retry control bar */}
      {dedupRetryableKeys.length > 0 && (
        <div className="border-t pt-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-foreground">Selective retry</span>
            <span className="text-muted-foreground">
              {selectedKeys.size} / {dedupRetryableKeys.length} selected
            </span>
            <div className="ml-auto flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-[11px]"
                disabled={retryRunning || dedupRetryableKeys.length === 0}
                onClick={() => onSelectAll(dedupRetryableKeys)}
              >
                Select all
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-[11px]"
                disabled={retryRunning || !anySelected}
                onClick={onClearSelection}
              >
                Clear
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="text-[11px] font-medium text-muted-foreground">
              Write back to:
            </label>
            <Select
              value={retryTargetReleaseStatus}
              onValueChange={(v) => onChangeRetryTarget(v as "preview" | "published")}
              disabled={retryRunning}
            >
              <SelectTrigger className="h-7 text-[11px] w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="preview" disabled={!canTargetPreview}>
                  Preview (DE)
                </SelectItem>
                <SelectItem value="published">Published (DE)</SelectItem>
              </SelectContent>
            </Select>
            {!canTargetPreview && retryTargetReleaseStatus === "preview" && (
              <span className="text-[11px] text-[color:var(--ink)] dark:text-[color:var(--gold-deep)]">
                No preview unitVersion from last translation — select "Published".
              </span>
            )}
          </div>

          <Button
            className="w-full h-8 text-xs"
            disabled={retryRunning || !anySelected}
            onClick={onRunRetry}
          >
            {retryRunning ? (
              <>
                <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                Retrying {selectedKeys.size} item(s)…
              </>
            ) : (
              <>
                <Languages className="mr-2 h-3.5 w-3.5" />
                Retry selected ({selectedKeys.size})
              </>
            )}
          </Button>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            The verifier feedback for each selected issue is forwarded to the translator.
            Only the selected items are re-translated; everything else stays as-is.
          </p>
        </div>
      )}
    </div>
  );
}

function VerifierIssueList({
  title,
  issues,
  tone,
  defaultOpen = true,
  selectable = true,
  selectedKeys,
  onToggleKey,
  onAcceptCognate,
  cognateAcceptBusy,
  savedCognateTerms,
  confirmedCognates,
}: {
  title: string;
  issues: VerifierIssueClient[];
  tone: "critical" | "warning" | "info";
  defaultOpen?: boolean;
  selectable?: boolean;
  selectedKeys: Set<string>;
  onToggleKey: (key: string) => void;
  onAcceptCognate: (terms: string[]) => void;
  cognateAcceptBusy: boolean;
  savedCognateTerms: Set<string>;
  confirmedCognates: Set<string>;
}) {
  const borderCls =
    tone === "critical"
      ? "border-[color:var(--line-soft)] dark:border-[color:var(--line-soft)] bg-[color:var(--red-soft)] dark:bg-[color:var(--red-soft)]"
      : tone === "warning"
      ? "border-[color:var(--line-soft)] dark:border-[color:var(--line-soft)] bg-[color:var(--gold-soft)] dark:bg-[color:var(--gold-soft)]"
      : "border-muted bg-muted/20";
  const titleCls =
    tone === "critical"
      ? "text-[color:var(--ink)] dark:text-[color:var(--red-deep)]"
      : tone === "warning"
      ? "text-[color:var(--ink)] dark:text-[color:var(--gold-deep)]"
      : "text-muted-foreground";

  return (
    <details className="text-xs" open={defaultOpen}>
      <summary
        className={`cursor-pointer select-none py-0.5 font-medium ${titleCls}`}
      >
        {title} ({issues.length})
      </summary>
      <div className="mt-2 space-y-1.5">
        {issues.map((iss, i) => {
          const checked = selectedKeys.has(iss.itemKey);
          const cbId = `verifier-iss-${iss.itemKey}-${i}`;
          return (
            <div
              key={`${iss.itemKey}-${i}`}
              className={`rounded border p-2 ${borderCls} ${
                selectable ? "flex gap-2 items-start" : ""
              }`}
            >
              {selectable && (
                <div className="pt-0.5 shrink-0">
                  <Checkbox
                    id={cbId}
                    checked={checked}
                    onCheckedChange={() => onToggleKey(iss.itemKey)}
                    aria-label={`Select ${iss.itemLabel} for retry`}
                  />
                </div>
              )}
              <label
                htmlFor={selectable ? cbId : undefined}
                className={`flex-1 ${selectable ? "cursor-pointer" : ""}`}
              >
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
                    {iss.itemKind}
                  </span>
                  <span className="font-medium text-foreground">{iss.itemLabel}</span>
                  <span className="text-[10px] text-muted-foreground">[{iss.code}]</span>
                </div>
                <div className="mt-1 text-foreground/90 whitespace-pre-wrap break-words">
                  {iss.issue}
                </div>
                {iss.suggestion && (
                  <div className="mt-1 text-muted-foreground italic whitespace-pre-wrap break-words">
                    Suggested: {iss.suggestion}
                  </div>
                )}
                {isUntranslatedLearnerPromptIssue(iss.code) && (() => {
                  const terms = confirmedCognateTermsInIssue(
                    `${iss.issue} ${iss.suggestion || ""}`,
                    confirmedCognates
                  );
                  if (terms.length === 0) return null;
                  const already = terms.every((t) => savedCognateTerms.has(t));
                  return (
                    <div className="mt-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        className="h-7 text-[11px]"
                        disabled={cognateAcceptBusy || already}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          onAcceptCognate(terms);
                        }}
                      >
                        {already
                          ? `Cognate gespeichert: ${terms.join(", ")}`
                          : `Als Cognate speichern: ${terms.join(", ")}`}
                      </Button>
                    </div>
                  );
                })()}
              </label>
            </div>
          );
        })}
      </div>
    </details>
  );
}
