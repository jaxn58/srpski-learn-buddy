import React from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { ChevronLeft, ChevronRight, Eye, EyeOff } from "lucide-react";
import { BrainMark } from "@/components/illustrations/BrainMark";
import { VocabularyMark } from "@/components/illustrations/featureMarks";
import {
  CheckCircleMark,
  DialoguesMark,
  ExercisesMark,
  FeedbackMark,
  GrammarMark,
  LightbulbMark,
  MasteryStarMark,
} from "@/components/illustrations/appMarks";
import { Link, useLocation, useParams } from "wouter";
import { MarkdownContent } from "@/components/MarkdownContent";
import { UnitContentAudioMarkdown } from "@/components/UnitContentAudioMarkdown";
// Sidebar import removed
import { AnimatedPage, AnimatedItem } from "@/components/AnimatedPage";
import { useTranslation } from "react-i18next";
import { InteractiveTest } from "@/components/InteractiveTest";
import { VocabularyDictionaryTable, type VocabularyDictionaryRow } from "@/components/vocabulary/VocabularyDictionaryTable";
import { useVocabularyAudioPlayback } from "@/hooks/useVocabularyAudioPlayback";
import { useBuddyModal } from "@/contexts/BuddyModalContext";

type VocabularyGroup = {
  title: string;
  // Normalized Serbian keys (trimmed/lowercased, spaces collapsed)
  serbianKeys: string[];
};

function normalizeProgressionFormattingInOverview(markdown: string): string {
  const lines = String(markdown || "").replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];

  let inProgression = false;
  let deindentNestedBullets = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";

    // Detect start of Progression block
    if (/^####\s+Progression\s*$/i.test(line.trim())) {
      inProgression = true;
      deindentNestedBullets = false;
      out.push(line);
      continue;
    }

    // Stop at the horizontal rule that usually ends the overview section
    if (inProgression && /^-{3,}\s*$/.test(line.trim())) {
      inProgression = false;
      deindentNestedBullets = false;
      out.push(line);
      continue;
    }

    if (!inProgression) {
      out.push(line);
      continue;
    }

    // Promote progression sub-sections to a consistent sub-heading hierarchy:
    // - "Prerequisites ..." and "New in this Unit" should look like siblings under "Progression".
    const prereqMatch = line.trim().match(/^\*\*Prerequisites\s*\(Known from earlier units\):\*\*\s*$/i);
    if (prereqMatch) {
      out.push("##### Prerequisites (Known from earlier units)");
      continue;
    }

    const newInMatch = line.trim().match(/^\*\*New in this Unit:\*\*\s*$/i);
    if (newInMatch) {
      out.push("##### New in this Unit");
      continue;
    }

    // Convert "- **New Vocabulary:**" / "- **New Grammar:**" into a paragraph-style label
    const newBlockMatch = line.match(/^\s*-\s+\*\*(New (Vocabulary|Grammar)):\*\*\s*$/i);
    if (newBlockMatch?.[1]) {
      const label = newBlockMatch[1];
      out.push(`**${label}:**`);
      deindentNestedBullets = true;
      continue;
    }

    // De-indent nested bullets so they become a clean list under the label
    if (deindentNestedBullets && /^\s{2}-\s+/.test(line)) {
      out.push(line.slice(2));
      continue;
    }

    // Reset de-indent mode when we leave the nested list area (blank lines are fine)
    if (deindentNestedBullets && line.trim() !== "" && !/^\s{2}-\s+/.test(line)) {
      deindentNestedBullets = false;
    }

    out.push(line);
  }

  // Avoid excessive blank lines after transformations
  return out.join("\n").replace(/\n{3,}/g, "\n\n");
}

function formatOverviewForDisplay(markdown: string): string {
  // Remove "## 1. Overview" header stored in DB, then normalize progression visuals.
  const base = String(markdown || "").replace(/^##\s+[^\n]+\n+/, "");
  return normalizeProgressionFormattingInOverview(base);
}

function normalizeSerbianKey(input: string): string {
  return String(input || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function extractVocabularyGroupsFromMarkdown(markdown: string): VocabularyGroup[] {
  // Normalize CRLF -> LF so regex boundaries behave consistently.
  const md = String(markdown || "").replace(/\r\n/g, "\n");
  if (!md.trim()) return [];

  // Grab "## 2. ..." section only (language-agnostic).
  // IMPORTANT: Don't use multiline `$` here (it matches end-of-line). We want end-of-string.
  // This must work for translated headings (e.g., "Vokabeln") too.
  const match = md.match(/##\s+2\.\s+[^\n]*\n[\s\S]+?(?=\n##\s+\d+\.|$)/);
  if (!match) return [];
  const section = match[0];

  const groups: VocabularyGroup[] = [];

  // Find each subsection heading ("### Title") and slice until the next heading.
  // Avoid using multiline `$` in lookaheads (it matches end-of-line and can truncate bodies).
  const headingRe = /^###\s+(.+?)\s*$/gm;
  const headings: Array<{ title: string; index: number; afterIndex: number }> = [];
  let hm: RegExpExecArray | null = null;
  while ((hm = headingRe.exec(section)) !== null) {
    const title = String(hm[1] || "").trim();
    if (!title) continue;
    headings.push({ title, index: hm.index, afterIndex: hm.index + hm[0].length });
  }
  for (let hIdx = 0; hIdx < headings.length; hIdx++) {
    const title = headings[hIdx].title;
    const bodyStart = headings[hIdx].afterIndex;
    const bodyEnd = headings[hIdx + 1]?.index ?? section.length;
    const body = section.slice(bodyStart, bodyEnd);

    const lines = body.split(/\r?\n/);
    const firstTableLineIdx = lines.findIndex((l) => l.trim().startsWith("|"));
    if (firstTableLineIdx < 0) continue;

    // Collect contiguous table lines
    const tableLines: string[] = [];
    for (let i = firstTableLineIdx; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim().startsWith("|")) break;
      tableLines.push(line);
    }
    if (tableLines.length < 3) continue; // header + separator + at least one row

    const parseRow = (line: string): string[] => {
      const raw = line.trim();
      const trimmed = raw.startsWith("|") ? raw.slice(1) : raw;
      const trimmed2 = trimmed.endsWith("|") ? trimmed.slice(0, -1) : trimmed;
      return trimmed2.split("|").map((c) => c.trim());
    };

    const headers = parseRow(tableLines[0]).map((h) => h.toLowerCase());
    // Accept translated header labels too ("Serbisch", "Srpski", etc.).
    const serbianIdx = headers.findIndex(
      (h) => h.includes("serbian") || h.includes("serbisch") || h.includes("srpski") || h.includes("srp")
    );
    if (serbianIdx < 0) continue;

    const serbianKeys: string[] = [];
    const seenKeys = new Set<string>();
    for (let i = 2; i < tableLines.length; i++) {
      const cells = parseRow(tableLines[i]);
      const serbianCell = cells[serbianIdx] ?? "";
      const key = normalizeSerbianKey(serbianCell);
      if (key && !seenKeys.has(key)) {
        seenKeys.add(key);
        serbianKeys.push(key);
      }
    }

    if (serbianKeys.length === 0) continue;
    groups.push({ title, serbianKeys });
  }

  return groups;
}

const UNIT_TAB_SEQUENCE = [
  { value: "overview", labelKey: "unit.tab.overview" },
  { value: "vocabulary", labelKey: "unit.tab.vocabulary" },
  { value: "grammar", labelKey: "unit.tab.grammar" },
  { value: "phrases", labelKey: "unit.tab.phrases" },
  { value: "dialogues", labelKey: "unit.tab.dialogues" },
  { value: "test", labelKey: "unit.tab.exercises" },
] as const;

type UnitTabValue = (typeof UNIT_TAB_SEQUENCE)[number]["value"];

function UnitTabContinueButton({
  label,
  onContinue,
}: {
  label: string;
  onContinue: () => void;
}) {
  const rowRef = React.useRef<HTMLDivElement>(null);

  React.useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;

    const updateClearance = () => {
      const buddy = document.querySelector<HTMLElement>("[data-ai-buddy]");
      const button = row.querySelector("button");
      if (!buddy || !button || row.getClientRects().length === 0) {
        if (row.style.paddingRight) row.style.paddingRight = "";
        if (row.style.marginRight) row.style.marginRight = "";
        return;
      }
      const currentPad = parseFloat(row.style.paddingRight) || 0;
      const currentMargin = parseFloat(row.style.marginRight) || 0;
      const buttonRight = button.getBoundingClientRect().right;
      // Padding moves a right-aligned button left. A negative margin moves it right.
      // Add both back so a later measurement still sees the uncorrected edge.
      const naturalRight = buttonRight + currentPad + currentMargin;
      const idealRight = buddy.getBoundingClientRect().left - 24;
      const rightAligned = window.matchMedia("(min-width: 768px)").matches;
      // Desktop row is right-aligned: a gap larger than 24px is closed by
      // shifting the row toward the buddy. Mobile keeps padding-only clearance,
      // because a negative margin would widen the page.
      const delta = naturalRight - idealRight;
      if (delta > 0.5) {
        const nextPad = `${Math.ceil(delta)}px`;
        if (row.style.paddingRight !== nextPad) row.style.paddingRight = nextPad;
        if (row.style.marginRight) row.style.marginRight = "";
      } else if (rightAligned && delta < -0.5) {
        const nextMargin = `${Math.floor(delta)}px`;
        if (row.style.marginRight !== nextMargin) row.style.marginRight = nextMargin;
        if (row.style.paddingRight) row.style.paddingRight = "";
      } else {
        if (row.style.paddingRight) row.style.paddingRight = "";
        if (row.style.marginRight) row.style.marginRight = "";
      }
    };

    updateClearance();
    const frame = window.requestAnimationFrame(() => updateClearance());
    const observer = new MutationObserver(updateClearance);
    observer.observe(document.body, { childList: true, subtree: true });
    const resizeObserver = new ResizeObserver(updateClearance);
    resizeObserver.observe(row);
    const button = row.querySelector("button");
    if (button) resizeObserver.observe(button);
    if (row.parentElement) resizeObserver.observe(row.parentElement);
    window.addEventListener("resize", updateClearance);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener("resize", updateClearance);
      row.style.paddingRight = "";
      row.style.marginRight = "";
    };
  }, []);

  return (
    <div ref={rowRef} className="mt-6 flex md:justify-end">
      <Button
        size="lg"
        className="lw-continue h-11 w-full gap-2 md:w-auto"
        onClick={onContinue}
      >
        {label}
      </Button>
    </div>
  );
}

function UnitStepButtons({
  prevUnit,
  nextUnit,
}: {
  prevUnit: number | null;
  nextUnit: number | null;
}) {
  const { t } = useTranslation();
  if (prevUnit == null && nextUnit == null) return null;

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      {prevUnit != null && (
        <Link href={`/unit/${prevUnit}`}>
          <Button
            variant="outline"
            size="sm"
            className="h-11 px-2 text-sm md:h-8 md:px-3"
          >
            {t("unit.previousUnit", { number: prevUnit })}
          </Button>
        </Link>
      )}
      {nextUnit != null && (
        <Link href={`/unit/${nextUnit}`}>
          <Button
            variant="outline"
            size="sm"
            className="h-11 px-2 text-sm md:h-8 md:px-3"
          >
            {t("unit.nextUnit", { number: nextUnit })}
          </Button>
        </Link>
      )}
    </div>
  );
}

export default function UnitView() {
  const { user, loading: authLoading } = useAuth();
  const { t, i18n } = useTranslation();
  const params = useParams();
  const unitNumber = parseInt(params.unitNumber || "1");
  const [, setLocation] = useLocation();
  const unitNumberValid = Number.isInteger(unitNumber) && unitNumber > 0;
  const { openBuddyModal } = useBuddyModal();
  
  // Use user's learning language or fallback.
  // ContentStudio Preview convenience: allow forcing language via URL, e.g. /unit/1?lang=de
  const forcedLanguage = React.useMemo(() => {
    try {
      if (typeof window === "undefined") return null;
      const p = new URLSearchParams(window.location.search);
      const l = String(p.get("lang") || "").trim().toLowerCase();
      if (!l) return null;
      const allowed = new Set(["en", "de", "sr", "es", "fr"]);
      return allowed.has(l) ? l : null;
    } catch {
      return null;
    }
  }, []);
  const displayLanguage = forcedLanguage || user?.learningLanguage || (i18n.language === "de" ? "de" : "en");
  const contentLng = displayLanguage === "de" ? "de" : "en";
  const tUnit = (
    key: string,
    defaultValueOrOptions?: string | Record<string, string>
  ) => {
    if (defaultValueOrOptions === undefined) {
      return t(key, { lng: contentLng });
    }
    if (typeof defaultValueOrOptions === "string") {
      return t(key, { lng: contentLng, defaultValue: defaultValueOrOptions });
    }
    return t(key, { lng: contentLng, ...defaultValueOrOptions });
  };

  // ContentStudio Preview toggle:
  //   /unit/3?view=published  -> superadmin sees the LIVE (published) content
  //   default (no param)      -> superadmin sees preview when an active preview exists
  //
  // Non-superadmins ignore this flag — they always get the published release
  // (the backend enforces that; the flag is purely a UI-level override for
  // authoring in Content Studio).
  //
  // Kept as `useState` so the "Show live" / "Back to preview" toggle can
  // update the URL and re-render without a full page reload.
  const [preferPublished, setPreferPublished] = React.useState<boolean>(() => {
    try {
      if (typeof window === "undefined") return false;
      const p = new URLSearchParams(window.location.search);
      return String(p.get("view") || "").trim().toLowerCase() === "published";
    } catch {
      return false;
    }
  });

  const setPreviewView = React.useCallback((mode: "preview" | "published") => {
    try {
      if (typeof window === "undefined") return;
      const url = new URL(window.location.href);
      if (mode === "published") {
        url.searchParams.set("view", "published");
      } else {
        url.searchParams.delete("view");
      }
      window.history.replaceState(null, "", url.toString());
    } catch {
      // no-op — URL update is a nicety, not required for the query switch.
    }
    setPreferPublished(mode === "published");
  }, []);

  // Load Unit Metadata & Content from DB
  const unitMetadata = useQuery(api.units.getUnitMetadata, {
    unitNumber,
    language: displayLanguage,
    preferPublished,
  });
  const content = useQuery(api.units.getUnitContentSections, {
    unitNumber,
    language: displayLanguage,
    preferPublished,
  });
  const vocabularyWithProgress = useQuery(api.vocabulary.getVocabularyWithProgress, {
    unitNumber,
    preferPublished,
  });
  const previewOverlay = useQuery(
    api.units.getUnitPreviewOverlayInfo,
    user?.role === "superadmin" ? { unitNumber } : "skip",
  );

  const { play, playingAudioId, loadingAudioId } = useVocabularyAudioPlayback();

  const vocabularyRows: VocabularyDictionaryRow[] = React.useMemo(() => {
    if (!vocabularyWithProgress || vocabularyWithProgress.length === 0) return [];

    const pickField = (value: unknown): string =>
      typeof value === "string" && value.trim() ? value.trim() : "";

    const getNoteForLanguage = (word: any, language: string): string | null => {
      if (!word) return null;
      if (language === "de") return pickField(word.noteDe) || null;
      if (language === "sr") return pickField(word.noteSr) || null;
      if (language === "es") return pickField(word.noteEs) || null;
      if (language === "fr") return pickField(word.noteFr) || null;
      return pickField(word.noteEn) || null;
    };

    const getTranslationForLanguage = (word: any, language: string): string => {
      const pick = (key: "en" | "de" | "sr" | "es" | "fr") => pickField(word[key]);
      const translation =
        language === "de"
          ? pick("de")
          : language === "sr"
            ? pick("sr")
            : language === "es"
              ? pick("es")
              : language === "fr"
                ? pick("fr")
                : pick("en");

      if (translation) return translation;
      return t(
        language === "de" ? "vocab.missingTranslation.de" : "vocab.missingTranslation.en"
      );
    };

    return vocabularyWithProgress.map((word: any, idx: number) => {
      const translation = getTranslationForLanguage(word, displayLanguage);
      const note = getNoteForLanguage(word, displayLanguage);

      const correctCount = Number(word.progress?.correctAnswerCount ?? 0) || 0;
      const incorrectCount = Number(word.progress?.incorrectAnswerCount ?? 0) || 0;
      const mastered = Boolean(word.progress?.mastered) || correctCount >= 3;

      return {
        id: String(word._id ?? idx),
        serbian: word.serbian,
        translation,
        note,
        audioStorageId: word.audioStorageId ?? null,
        unitNumber: word.unitNumber ?? unitNumber,
        mastery: { correctCount, incorrectCount, mastered },
      } satisfies VocabularyDictionaryRow;
    });
  }, [vocabularyWithProgress, displayLanguage, t, unitNumber]);

  const vocabularyGroupsForUnitView = React.useMemo(() => {
    const md = content?.vocabulary;
    const groups = md ? extractVocabularyGroupsFromMarkdown(md) : [];
    if (!groups.length || vocabularyRows.length === 0) {
      return { hasGroups: false as const, groups: [] as Array<{ title: string; rows: VocabularyDictionaryRow[] }> };
    }

    const rowByKey = new Map<string, VocabularyDictionaryRow>();
    for (const row of vocabularyRows) {
      rowByKey.set(normalizeSerbianKey(row.serbian), row);
    }

    const usedKeys = new Set<string>();
    const grouped = groups
      .map((g) => {
        const rows = g.serbianKeys
          .map((k) => rowByKey.get(k))
          .filter((r): r is VocabularyDictionaryRow => Boolean(r));
        for (const k of g.serbianKeys) usedKeys.add(k);
        return { title: g.title, rows };
      })
      .filter((g) => g.rows.length > 0);

    // Only switch to grouped view if we have at least 2 groups with content.
    if (grouped.length < 2) {
      return { hasGroups: false as const, groups: [] as Array<{ title: string; rows: VocabularyDictionaryRow[] }> };
    }

    // Any remaining words (not present in markdown tables) go to "Other".
    const remaining: VocabularyDictionaryRow[] = vocabularyRows.filter(
      (r) => !usedKeys.has(normalizeSerbianKey(r.serbian))
    );
    if (remaining.length > 0) {
      grouped.push({ title: "Other", rows: remaining });
    }

    return { hasGroups: true as const, groups: grouped };
  }, [content?.vocabulary, vocabularyRows]);

  // Determine Module from unitMetadata
  const moduleSlug = unitMetadata?.moduleId;
  
  // Try to get module by slug (new consolidated structure)
  const moduleMetadata = useQuery(api.modules.getModuleBySlug, 
    moduleSlug ? { slug: moduleSlug } : "skip"
  );
  
  // Fallback: Try old getModuleMetadata if new structure doesn't exist
  const oldModuleMetadata = useQuery(api.modules.getModuleMetadata,
    moduleSlug && !moduleMetadata ? { moduleId: moduleSlug, language: displayLanguage } : "skip"
  );

  const moduleTitle = React.useMemo(() => {
    if (!moduleSlug) {
      return undefined;
    }

    const sanitizeTitle = (rawTitle: string) => {
      const parenthesesMatch = rawTitle.match(/\(([^)]+)\)/);
      if (parenthesesMatch?.[1]) {
        return parenthesesMatch[1].trim();
      }
      return rawTitle.trim();
    };

    // Use new consolidated structure if available
    if (moduleMetadata) {
      const title = displayLanguage === "de" ? moduleMetadata.titleDe : moduleMetadata.titleEn;
      if (title) {
        return sanitizeTitle(title);
      }
    }

    // Fallback to old structure
    if (oldModuleMetadata?.title) {
      return sanitizeTitle(oldModuleMetadata.title);
    }

    return undefined;
  }, [moduleSlug, moduleMetadata, oldModuleMetadata, displayLanguage]);

  // Progress hooks
  const progress = useQuery(api.progress.getUserProgress);
  const masteryStatus = useQuery(api.progress.getUnitMasteryStatus, { unitNumber });
  const unitAccess = useQuery(api.units.getUnitAccess, unitNumberValid ? { unitNumber } : "skip");
  const accessInfo = useQuery(api.subscriptions.getAccessibleUnits);
  const unitCatalog = useQuery(api.units.getAllUnitsMetadata, { language: contentLng });
  const [activeTab, setActiveTab] = React.useState<UnitTabValue>("overview");

  const goToUnitTab = React.useCallback((tab: UnitTabValue) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, []);

  // Derived values
  const accessPending =
    unitNumberValid && (unitAccess === undefined || unitAccess.allowed === false);
  const isLoading =
    accessPending ||
    unitMetadata === undefined ||
    content === undefined ||
    unitCatalog === undefined ||
    (!!user && accessInfo === undefined);
  const isCompleted = progress?.completedUnits?.includes(unitNumber) || false;
  const isMastered = masteryStatus?.isMastered ?? false;
  // Beta unit access is governed by the admin-tunable beta unit limit.
  const betaCap = accessInfo?.isBeta ? accessInfo.maxUnits : null;

  const publishedUnitNumbers = new Set(
    ((unitCatalog ?? []) as Array<{ unitNumber?: number | null }>)
      .map((unit) => Number(unit.unitNumber))
      .filter((n) => Number.isFinite(n))
  );
  const nextCandidate = unitNumber + 1;
  const nextExists = publishedUnitNumbers.has(nextCandidate);
  const nextWithinCap = betaCap === null || nextCandidate <= betaCap;
  const nextUnit = nextExists && nextWithinCap ? nextCandidate : null;
  const prevUnit = unitNumber > 1 ? unitNumber - 1 : null;

  React.useEffect(() => {
    if (!unitAccess || unitAccess.allowed) return;
    const reason = unitAccess.reason ?? "curriculum";
    setLocation(`/units?locked=${unitNumber}&reason=${reason}`, { replace: true });
  }, [unitAccess, unitNumber, setLocation]);

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen p-4 md:p-6 lg:p-8 space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-6 w-64" />
        <div className="space-y-4">
          <Skeleton className="h-40 w-full rounded-[16px]" />
          <Skeleton className="h-32 w-full rounded-[16px]" />
          <Skeleton className="h-32 w-full rounded-[16px]" />
        </div>
      </div>
    );
  }

  if (!user || !unitMetadata) {
    return <div className="min-h-screen flex items-center justify-center">{t('unit.notFound')}</div>;
  }

  const unitDescription =
    unitMetadata.description && String(unitMetadata.description).trim()
      ? String(unitMetadata.description).trim()
      : null;

  const unitTopicsForBadges = unitMetadata.topics ?? [];

  return (
    <AnimatedPage className="md:[&_[data-slot=card-header]]:px-9 md:[&_[data-slot=card-content]]:px-9 md:[&_[data-slot=card-footer]]:px-9">
      <header
        className="sticky top-16 z-40 -mx-4 -mt-4 bg-background px-4 md:-mx-6 md:-mt-6 md:px-6 lg:-mx-8 lg:-mt-8 lg:px-8 transition-all duration-200 max-md:mb-0 max-md:flex max-md:h-16 max-md:items-center md:mb-6 md:pt-4 md:pb-2"
      >
        <div className="hidden md:flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center text-sm text-muted-foreground">
            <Link href="/dashboard" className="hover:text-foreground transition-colors">
              {t("sidebar.home")}
            </Link>
            {moduleTitle && moduleSlug && (
              <>
                <ChevronRight className="h-4 w-4 mx-1" />
                <Link
                  href={`/units#module-${moduleSlug}`}
                  className="hover:text-foreground transition-colors"
                >
                  {moduleTitle}
                </Link>
              </>
            )}
            {unitMetadata && (
              <>
                <ChevronRight className="h-4 w-4 mx-1" />
                <span className="font-semibold text-foreground">
                  {unitMetadata.title}{" "}
                  <span className="font-normal text-muted-foreground">
                    {t('unit.number', { number: unitNumber })}
                  </span>
                </span>
              </>
            )}
          </div>

          <UnitStepButtons prevUnit={prevUnit} nextUnit={nextUnit} />
        </div>

        <div className="flex w-full min-w-0 items-center gap-2 md:hidden">
          <Link
            href={moduleSlug ? `/units#module-${moduleSlug}` : "/dashboard"}
            className="flex min-h-11 shrink-0 items-center gap-0.5 text-sm text-muted-foreground hover:text-foreground"
            aria-label={moduleTitle || t("sidebar.home")}
          >
            <ChevronLeft className="h-4 w-4 shrink-0" />
            <span className="max-w-[6.5rem] truncate">{moduleTitle || t("sidebar.home")}</span>
          </Link>
          <p className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
            {unitMetadata.title}
          </p>
          <UnitStepButtons prevUnit={prevUnit} nextUnit={nextUnit} />
        </div>
      </header>

      {/* Content-Studio Preview banner (superadmin only, shown whenever a
          preview release exists for this unit — regardless of which view is
          currently active, so the superadmin always sees both counts). */}
      {previewOverlay?.isSuperadmin && previewOverlay.hasActivePreview && (
        <AnimatedItem>
          <div
            className={`mb-6 rounded-[16px] border border-[color:var(--line-soft)] px-4 py-3 ${
              preferPublished
                ? "bg-[color:var(--blue-soft)] text-[color:var(--ink)]"
                : "bg-[color:var(--gold-soft)] text-[color:var(--ink)]"
            }`}
            role="status"
            aria-live="polite"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                {preferPublished ? (
                  <EyeOff className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                ) : (
                  <Eye className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <div className="text-sm font-semibold">
                    {preferPublished
                      ? "Live view (published release)"
                      : "Preview mode (draft release)"}
                  </div>
                  <div className="mt-0.5 text-sm opacity-90">
                    Only superadmins see this banner. Regular learners always
                    get the published release.
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    <span>
                      <span className="font-medium">Preview:</span>{" "}
                      v{previewOverlay.previewUnitVersion ?? "?"} — vocab {previewOverlay.vocabPreviewCount}, content {previewOverlay.contentPreviewCount}, tests {previewOverlay.testsPreviewCount}
                    </span>
                    <span>
                      <span className="font-medium">Published:</span>{" "}
                      v{previewOverlay.publishedUnitVersion ?? "?"} — vocab {previewOverlay.vocabPublishedCount}, content {previewOverlay.contentPublishedCount}, tests {previewOverlay.testsPublishedCount}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {preferPublished ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setPreviewView("preview")}
                  >
                    Back to preview
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setPreviewView("published")}
                  >
                    Show live
                  </Button>
                )}
              </div>
            </div>
          </div>
        </AnimatedItem>
      )}

      {/* Header Card */}
      <AnimatedItem className="hidden md:block">
        <Card className="mb-6">
          <CardHeader>
            <div className="flex flex-col sm:flex-row justify-between items-start gap-2">
              <div>
                <CardTitle className="mb-2 font-heading text-[29px] font-bold">{unitMetadata.title}</CardTitle>
                {unitDescription && (
                  <CardDescription className="text-base">{unitDescription}</CardDescription>
                )}
                <div className="flex flex-wrap gap-2 mt-2">
                  {unitTopicsForBadges.map((topic: string, i: number) => (
                    <Badge key={i} variant="secondary">
                      {topic}
                    </Badge>
                  ))}
                </div>
              </div>
              <div className="flex gap-2">
                {isCompleted && (
                  <Badge>
                    <CheckCircleMark className="w-4 h-4 mr-1" /> {t("unit.completed")}
                  </Badge>
                )}
                {isMastered && (
                  <Badge>
                    <MasteryStarMark className="w-4 h-4 mr-1" /> {t('unit.mastered')}
                  </Badge>
                )}
              </div>
            </div>
          </CardHeader>
        </Card>
      </AnimatedItem>

      {/* New 6-Tab Structure */}
      <AnimatedItem className="max-md:!transform-none">
        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as UnitTabValue)}
          className="w-full"
        >
          <TabsList className="grid h-auto w-full grid-cols-3 gap-1 bg-muted p-1 md:grid-cols-6">
            <TabsTrigger value="overview" className="h-auto min-h-11 flex-none gap-1 whitespace-normal px-1.5 py-2 text-sm md:h-[calc(100%-1px)] md:min-h-0 md:flex-1 md:gap-2 md:whitespace-nowrap md:px-3 md:py-1 md:text-sm"><LightbulbMark className="w-3.5 h-3.5 shrink-0 md:w-4 md:h-4"/> <span className="md:truncate">{tUnit("unit.tab.overview")}</span></TabsTrigger>
            <TabsTrigger value="vocabulary" className="h-auto min-h-11 flex-none gap-1 whitespace-normal px-1.5 py-2 text-sm md:h-[calc(100%-1px)] md:min-h-0 md:flex-1 md:gap-2 md:whitespace-nowrap md:px-3 md:py-1 md:text-sm"><VocabularyMark className="w-3.5 h-3.5 shrink-0 md:w-4 md:h-4" scale={1.14}/> <span className="md:truncate">{tUnit("unit.tab.vocabulary")}</span></TabsTrigger>
            <TabsTrigger value="grammar" className="h-auto min-h-11 flex-none gap-1 whitespace-normal px-1.5 py-2 text-sm md:h-[calc(100%-1px)] md:min-h-0 md:flex-1 md:gap-2 md:whitespace-nowrap md:px-3 md:py-1 md:text-sm"><GrammarMark className="h-5 w-6 shrink-0 md:h-6 md:w-7"/> <span className="md:truncate">{tUnit("unit.tab.grammar")}</span></TabsTrigger>
            <TabsTrigger value="phrases" className="h-auto min-h-11 flex-none gap-1 whitespace-normal px-1.5 py-2 text-sm md:h-[calc(100%-1px)] md:min-h-0 md:flex-1 md:gap-2 md:whitespace-nowrap md:px-3 md:py-1 md:text-sm"><FeedbackMark className="w-3.5 h-3.5 shrink-0 md:w-4 md:h-4"/> <span className="md:truncate">{tUnit("unit.tab.phrases")}</span></TabsTrigger>
            <TabsTrigger value="dialogues" className="h-auto min-h-11 flex-none gap-1 whitespace-normal px-1.5 py-2 text-sm md:h-[calc(100%-1px)] md:min-h-0 md:flex-1 md:gap-2 md:whitespace-nowrap md:px-3 md:py-1 md:text-sm"><DialoguesMark className="w-3.5 h-3.5 shrink-0 md:w-4 md:h-4"/> <span className="md:truncate">{tUnit("unit.tab.dialogues")}</span></TabsTrigger>
            <TabsTrigger value="test" className="h-auto min-h-11 flex-none gap-1 whitespace-normal px-1.5 py-2 text-sm md:h-[calc(100%-1px)] md:min-h-0 md:flex-1 md:gap-2 md:whitespace-nowrap md:px-3 md:py-1 md:text-sm"><ExercisesMark className="w-3.5 h-3.5 shrink-0 md:w-4 md:h-4"/> <span className="md:truncate">{tUnit("unit.tab.exercises")}</span></TabsTrigger>
          </TabsList>

          <div className="mt-3 space-y-2 md:hidden">
            {unitDescription && (
              <p className="text-sm leading-snug text-muted-foreground">{unitDescription}</p>
            )}
            {unitTopicsForBadges.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {unitTopicsForBadges.map((topic: string, i: number) => (
                  <Badge key={i} variant="secondary">
                    {topic}
                  </Badge>
                ))}
              </div>
            )}
            {(isCompleted || isMastered) && (
              <div className="flex flex-wrap gap-2">
                {isCompleted && (
                  <Badge>
                    <CheckCircleMark className="w-4 h-4 mr-1" /> {t("unit.completed")}
                  </Badge>
                )}
                {isMastered && (
                  <Badge>
                    <MasteryStarMark className="w-4 h-4 mr-1" /> {t("unit.mastered")}
                  </Badge>
                )}
              </div>
            )}
          </div>

            {/* 1. Overview */}
            <TabsContent value="overview" className="mt-6">
              <Card>
                <CardHeader>
                  <CardTitle className="font-heading text-[22px] font-bold">{tUnit("unit.section.overview.title")}</CardTitle>
                  <CardDescription>{tUnit("unit.section.overview.desc")}</CardDescription>
                </CardHeader>
                <CardContent>
                  {content?.overview ? (
                    <MarkdownContent
                      content={formatOverviewForDisplay(content.overview)}
                      compactOnMobile
                      unitLayout
                    />
                  ) : (
                    <p className="text-muted-foreground text-center py-8">No overview available.</p>
                  )}
                </CardContent>
              </Card>
              <UnitTabContinueButton
                label={tUnit("unit.continueToTab", { tab: tUnit("unit.tab.vocabulary") })}
                onContinue={() => goToUnitTab("vocabulary")}
              />
            </TabsContent>

            {/* 2. Vocabulary */}
            <TabsContent value="vocabulary" className="mt-6">
              <Card>
                <CardHeader>
                  <CardTitle className="font-heading text-[22px] font-bold">{tUnit("unit.section.vocabulary.title")}</CardTitle>
                  <CardDescription>{tUnit("unit.section.vocabulary.desc")}</CardDescription>
                </CardHeader>
                <CardContent>
                  {vocabularyWithProgress === undefined ? (
                    <div className="py-6 space-y-3">
                      {[1, 2, 3].map((i) => (
                        <Skeleton key={i} className="h-12 w-full rounded-md" />
                      ))}
                    </div>
                  ) : vocabularyRows.length > 0 ? (
                    vocabularyGroupsForUnitView.hasGroups ? (
                      <div className="space-y-10">
                        {vocabularyGroupsForUnitView.groups.map((group) => (
                          <div key={group.title}>
                            <h3 className="mb-4 text-[20px] font-semibold">{group.title}</h3>
                            <VocabularyDictionaryTable
                              contentLanguage={contentLng}
                              rows={group.rows}
                              onPlayAudio={({ vocabularyId, serbianWord, unitNumber, audioStorageId }) =>
                                play({ vocabularyId, serbianWord, unitNumber, audioStorageId })
                              }
                              playingAudioId={playingAudioId}
                              loadingAudioId={loadingAudioId}
                            />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <VocabularyDictionaryTable
                        contentLanguage={contentLng}
                        rows={vocabularyRows}
                        onPlayAudio={({ vocabularyId, serbianWord, unitNumber, audioStorageId }) =>
                          play({ vocabularyId, serbianWord, unitNumber, audioStorageId })
                        }
                        playingAudioId={playingAudioId}
                        loadingAudioId={loadingAudioId}
                      />
                    )
                  ) : content?.vocabulary ? (
                    <MarkdownContent
                      content={content.vocabulary.replace(/^##\s+[^\n]+\n+/, "")}
                      compactOnMobile
                      unitLayout
                    />
                  ) : (
                    <p className="text-center py-8 text-muted-foreground">No vocabulary loaded.</p>
                  )}
                  <div className="mt-6 flex md:justify-end">
                    <Link href={`/vocabulary?unit=${unitNumber}`} className="w-full md:w-auto">
                      <Button variant="outline" className="w-full md:w-auto">{tUnit("unit.practiceInVocabTrainer")}</Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
              <UnitTabContinueButton
                label={tUnit("unit.continueToTab", { tab: tUnit("unit.tab.grammar") })}
                onContinue={() => goToUnitTab("grammar")}
              />
            </TabsContent>

            {/* 3. Grammar */}
            <TabsContent value="grammar" className="mt-6">
              <Card>
                <CardHeader>
                  <CardTitle className="font-heading text-[22px] font-bold">{tUnit("unit.section.grammar.title")}</CardTitle>
                  <CardDescription>{tUnit("unit.section.grammar.desc")}</CardDescription>
                </CardHeader>
                <CardContent>
                  {content?.grammar ? (
                    <>
                      <MarkdownContent
                        content={content.grammar.replace(/^##\s+[^\n]+\n+/, "")}
                        compactOnMobile
                        unitLayout
                      />
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => openBuddyModal(t("buddy.prefill.explainGrammar", { unit: unitNumber }), unitNumber)}
                        onKeyDown={(e) => e.key === "Enter" && openBuddyModal(t("buddy.prefill.explainGrammar", { unit: unitNumber }), unitNumber)}
                        className="mt-6 flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] border border-[color:var(--line-soft)] bg-[color:var(--muted)] p-4 transition-colors hover:bg-[color:var(--muted)]"
                      >
                        <BrainMark className="h-8 w-9 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">{tUnit("unit.askBuddy.grammar.title", "Need more help?")}</p>
                          <p className="text-sm text-muted-foreground">{tUnit("unit.askBuddy.grammar.desc", "Ask Learn Buddy to explain this grammar topic in detail.")}</p>
                        </div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                      </div>
                    </>
                  ) : (
                    <p className="text-muted-foreground text-center py-8">No grammar content available.</p>
                  )}
                </CardContent>
              </Card>
              <UnitTabContinueButton
                label={tUnit("unit.continueToTab", { tab: tUnit("unit.tab.phrases") })}
                onContinue={() => goToUnitTab("phrases")}
              />
            </TabsContent>

            {/* 4. Phrases */}
            <TabsContent value="phrases" className="mt-6">
              <Card>
                <CardHeader>
                  <CardTitle className="font-heading text-[22px] font-bold">{tUnit("unit.section.phrases.title")}</CardTitle>
                  <CardDescription>{tUnit("unit.section.phrases.desc")}</CardDescription>
                </CardHeader>
                <CardContent>
                  {content?.phrases ? (
                    <>
                      <UnitContentAudioMarkdown
                        content={content.phrases.replace(/^##\s+[^\n]+\n+/, "")}
                        unitNumber={unitNumber}
                        language={displayLanguage}
                        contentType="phrases"
                      />
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => openBuddyModal(t("buddy.prefill.practicePhrases", { unit: unitNumber }), unitNumber)}
                        onKeyDown={(e) => e.key === "Enter" && openBuddyModal(t("buddy.prefill.practicePhrases", { unit: unitNumber }), unitNumber)}
                        className="mt-6 flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] border border-[color:var(--line-soft)] bg-[color:var(--muted)] p-4 transition-colors hover:bg-[color:var(--muted)]"
                      >
                        <BrainMark className="h-8 w-9 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">{tUnit("unit.askBuddy.phrases.title", "Want to practice?")}</p>
                          <p className="text-sm text-muted-foreground">{tUnit("unit.askBuddy.phrases.desc", "Practice these phrases with Learn Buddy in a conversation.")}</p>
                        </div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                      </div>
                    </>
                  ) : (
                    <p className="text-muted-foreground text-center py-8">No phrases available.</p>
                  )}
                </CardContent>
              </Card>
              <UnitTabContinueButton
                label={tUnit("unit.continueToTab", { tab: tUnit("unit.tab.dialogues") })}
                onContinue={() => goToUnitTab("dialogues")}
              />
            </TabsContent>

            {/* 5. Dialogues */}
            <TabsContent value="dialogues" className="mt-6">
              <Card>
                <CardHeader>
                  <CardTitle className="font-heading text-[22px] font-bold">{tUnit("unit.section.dialogues.title")}</CardTitle>
                  <CardDescription>{tUnit("unit.section.dialogues.desc")}</CardDescription>
                </CardHeader>
                <CardContent>
                  {content?.dialogues ? (
                    <>
                      <UnitContentAudioMarkdown
                        content={content.dialogues.replace(/^##\s+[^\n]+\n+/, "")}
                        unitNumber={unitNumber}
                        language={displayLanguage}
                        contentType="dialogues"
                      />
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => openBuddyModal(t("buddy.prefill.practiceDialogues", { unit: unitNumber }), unitNumber)}
                        onKeyDown={(e) => e.key === "Enter" && openBuddyModal(t("buddy.prefill.practiceDialogues", { unit: unitNumber }), unitNumber)}
                        className="mt-6 flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] border border-[color:var(--line-soft)] bg-[color:var(--muted)] p-4 transition-colors hover:bg-[color:var(--muted)]"
                      >
                        <BrainMark className="h-8 w-9 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">{tUnit("unit.askBuddy.dialogues.title", "Want to practice?")}</p>
                          <p className="text-sm text-muted-foreground">{tUnit("unit.askBuddy.dialogues.desc", "Practice these dialogues with Learn Buddy in a role-play conversation.")}</p>
                        </div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                      </div>
                    </>
                  ) : (
                    <p className="text-muted-foreground text-center py-8">No dialogues available.</p>
                  )}
                </CardContent>
              </Card>
              <UnitTabContinueButton
                label={tUnit("unit.continueToTab", { tab: tUnit("unit.tab.exercises") })}
                onContinue={() => goToUnitTab("test")}
              />
            </TabsContent>

            {/* 6. Interactive Test */}
            <TabsContent value="test" className="mt-6">
              <Card>
                <CardHeader>
                  <CardTitle className="font-heading text-[22px] font-bold">{tUnit("unit.section.exercises.title")}</CardTitle>
                  <CardDescription>{tUnit("unit.section.exercises.desc")}</CardDescription>
                </CardHeader>
                <CardContent>
                  <InteractiveTest
                    unitNumber={unitNumber}
                    language={displayLanguage}
                    preferPublished={preferPublished}
                  />
                </CardContent>
              </Card>
            </TabsContent>
        </Tabs>
      </AnimatedItem>
    </AnimatedPage>
  );
}
