import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../../convex/_generated/api";
import { WEEKLY_XP_TARGET } from "../../../convex/gamification";

type DashboardLibraryFolder = NonNullable<
  FunctionReturnType<typeof api.chatLibrary.listFolders>
>[number];
type DashboardLeaderboardEntry =
  FunctionReturnType<typeof api.leaderboard.getPublicLeaderboard>["entries"][number];
type DashboardWishlistItem = NonNullable<
  FunctionReturnType<typeof api.wishlist.listWishlistItems>
>[number];
import {
  BookOpen,
  ChevronRight,
  ChevronUp,
  HardDrive,
  Paperclip,
  Star,
  Loader2,
  X,
  Gift,
  Folder,
  FileText,
} from "lucide-react";
import { BrainMark } from "@/components/illustrations/BrainMark";
import {
  BookMark,
  BulbMark,
  ChatBubbleMark,
  CoffeeScene,
  FlameMark,
  HeroShapes,
  LockMark,
  SpeakerMark,
  Squiggle,
  StarMark,
  TrophyMark,
} from "@/components/illustrations/marks";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { WelcomeOnboarding } from "@/components/WelcomeOnboarding";
import { AnimatedPage, AnimatedItem, AnimatedStagger } from "@/components/AnimatedPage";
import {
  dashboardAnnouncementDismissKey,
  legacyDashboardAnnouncementDismissKeys,
} from "@/lib/dashboardAnnouncementKeys";
import { useVocabularyAudioPlayback } from "@/hooks/useVocabularyAudioPlayback";
import { EmptyState } from "@/components/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useFeatureAccess,
  canUseChatAttachments,
  canUseChatLibrary,
  canUseKnowledgeRack,
} from "@/hooks/useFeatureAccess";

import { useMemo, useState, useEffect, useCallback } from "react";
import { useLanguage } from "@/contexts/LanguageContext";

type UnitMetadataRow = {
  unitNumber: number;
  language: string;
  title?: string;
  description?: string;
  topics?: string[];
  moduleMetadataId?: string;
  moduleId?: string;
};

type DashboardModule = {
  _id: string;
  slug?: string;
  moduleNumber?: number;
};

type AudioSample = {
  id: string;
  serbian: string;
  translation?: string;
  audioStorageId?: string | null;
};

type WishlistStatus =
  | "pending"
  | "submitted"
  | "in_review"
  | "on_todo_list"
  | "im_working_on_it"
  | "shipped"
  | "duplicate"
  | "rejected";

function wishlistStatusToken(status: WishlistStatus): {
  key: string;
  className: string;
} {
  switch (status) {
    case "on_todo_list":
      return {
        key: "dashboard.community.wishlist.status.on_todo_list",
        className:
          "bg-[color:var(--purple-soft)] text-[color:var(--ink)] border-[color:var(--ink)]",
      };
    case "im_working_on_it":
      return {
        key: "dashboard.community.wishlist.status.im_working_on_it",
        className:
          "bg-[color:var(--green-soft)] text-[color:var(--ink)] border-[color:var(--ink)]",
      };
    case "shipped":
      return {
        key: "dashboard.community.wishlist.status.shipped",
        className:
          "bg-[color:var(--green-soft)] text-[color:var(--ink)] border-[color:var(--ink)]",
      };
    case "in_review":
      return {
        key: "dashboard.community.wishlist.status.in_review",
        className:
          "bg-[color:var(--gold-soft)] text-[color:var(--ink)] border-[color:var(--ink)]",
      };
    default:
      return {
        key: "dashboard.community.wishlist.status.pending",
        className:
          "bg-[color:var(--blue-soft)] text-[color:var(--ink)] border-[color:var(--ink)]",
      };
  }
}

export default function Dashboard() {
  const { user, loading: authLoading } = useAuth();
  const { t, i18n } = useTranslation();
  const { language: uiLanguage } = useLanguage();
  const featureAccess = useFeatureAccess();
  const hasChatAttachments = canUseChatAttachments(featureAccess);
  const hasChatLibrary = canUseChatLibrary(featureAccess);
  const hasKnowledgeRack = canUseKnowledgeRack(featureAccess);
  const hasLibraryAccess = hasChatLibrary || hasKnowledgeRack;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const [checkoutReturn, setCheckoutReturn] = useState<null | { kind: "purchase" | "upgrade"; startedAt: number }>(
    null
  );

  const clearCheckoutReturnParams = () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("purchase");
      url.searchParams.delete("upgrade");
      const qs = url.searchParams.toString();
      window.history.replaceState({}, "", `${url.pathname}${qs ? `?${qs}` : ""}${url.hash || ""}`);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const purchase = params.get("purchase");
    const upgrade = params.get("upgrade");
    const kind = purchase ? ("purchase" as const) : upgrade ? ("upgrade" as const) : null;
    const value = purchase ?? upgrade;

    if (!kind || (value !== "return" && value !== "success")) return;

    setCheckoutReturn({ kind, startedAt: Date.now() });
    toast.info(t("billing.checkout.closedVerifying"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const displayLanguage = user?.learningLanguage || (i18n.language === "de" ? "de" : "en");

  const progress = useQuery(api.progress.getUserProgress);
  const progressLoading = progress === undefined;
  const accessibleUnits = useQuery(api.subscriptions.getAccessibleUnits);
  const currentSubscription = useQuery(api.subscriptions.getCurrent);

  const masteredUnits = useQuery(api.progress.getMasteredUnits, user ? undefined : "skip");
  const safeCurrentUnit =
    typeof progress?.currentUnit === "number" && Number.isFinite(progress.currentUnit) && progress.currentUnit > 0
      ? progress.currentUnit
      : 1;

  useEffect(() => {
    if (!checkoutReturn) return;
    const sub: { status?: string; planType?: string; plan?: string } | null | undefined = currentSubscription;
    if (sub === undefined) return;

    const status = String(sub?.status || "");
    const planType = String(sub?.planType ?? sub?.plan ?? "")
      .trim()
      .toLowerCase();
    const isPaidPlan =
      planType === "intensive" ||
      planType === "balanced" ||
      planType === "standard" ||
      planType === "relaxed";

    if (status === "active" && isPaidPlan) {
      toast.success(t("billing.checkout.paymentConfirmed"));
      clearCheckoutReturnParams();
      setCheckoutReturn(null);
      return;
    }

    if (status === "past_due") {
      toast.error(t("billing.checkout.paymentFailed"));
      clearCheckoutReturnParams();
      setCheckoutReturn(null);
    }
  }, [checkoutReturn, currentSubscription, t]);

  useEffect(() => {
    if (!checkoutReturn) return;

    const timeoutId = window.setTimeout(() => {
      toast.info(t("billing.checkout.notConfirmedYet"));
      clearCheckoutReturnParams();
      setCheckoutReturn(null);
    }, 30_000);

    return () => window.clearTimeout(timeoutId);
  }, [checkoutReturn, t]);

  const units = useQuery(api.units.getAllUnitsMetadata, { language: displayLanguage });
  const dbModules = useQuery(api.modules.getAllModulesConsolidated);
  const todayStart = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }, []);
  const dashboardStats = useQuery(api.progress.getDashboardStats, { todayStart });
  const seedDay = new Date().toISOString().slice(0, 10);
  const practicePreview = useQuery(
    api.vocabulary.getPracticePreview,
    progressLoading ? "skip" : { unitNumber: safeCurrentUnit, seedDay, audioCount: 5, language: displayLanguage }
  );
  const libraryHubStats = useQuery(
    api.documents.getLibraryHubStats,
    user && hasLibraryAccess ? {} : "skip"
  );
  const libraryFolders = useQuery(api.chatLibrary.listFolders, hasChatLibrary ? {} : "skip");

  const leaderboardTop5 = useQuery(
    api.leaderboard.getPublicLeaderboard,
    user ? { period: "7d", limit: 5 } : "skip"
  );
  const wishlistTop = useQuery(
    api.wishlist.listWishlistItems,
    user ? { sort: "top" } : "skip"
  );

  const [showOnboarding, setShowOnboarding] = useState(false);
  const { play, playingAudioId, loadingAudioId } = useVocabularyAudioPlayback();
  const [showAnnouncementBanner, setShowAnnouncementBanner] = useState(true);

  const activeAnnouncement = useQuery(
    api.dashboardAnnouncements.getActiveDashboardAnnouncementForUser,
    user ? { language: uiLanguage } : "skip"
  );

  useEffect(() => {
    if (!user || activeAnnouncement === undefined) return;
    if (activeAnnouncement === null) {
      setShowAnnouncementBanner(false);
      return;
    }

    const dismissKey = dashboardAnnouncementDismissKey(
      user._id,
      activeAnnouncement.key,
      activeAnnouncement.activationGeneration
    );

    try {
      if (activeAnnouncement.activationGeneration === 1) {
        for (const legacyKey of legacyDashboardAnnouncementDismissKeys(user._id, activeAnnouncement.key)) {
          if (localStorage.getItem(legacyKey) === "true") {
            localStorage.setItem(dismissKey, "true");
          }
        }
      }
      setShowAnnouncementBanner(localStorage.getItem(dismissKey) !== "true");
    } catch {
      setShowAnnouncementBanner(true);
    }
  }, [user, activeAnnouncement]);

  const handleDismissAnnouncementBanner = () => {
    if (!user || !activeAnnouncement) return;
    try {
      localStorage.setItem(
        dashboardAnnouncementDismissKey(user._id, activeAnnouncement.key, activeAnnouncement.activationGeneration),
        "true"
      );
      setShowAnnouncementBanner(false);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (user) {
      const isDisabled = localStorage.getItem(`onboarding_disabled_${user._id}`);
      if (!isDisabled) {
        setShowOnboarding(true);
      }
    }
  }, [user]);

  const handleCloseOnboarding = (disableAutoShow: boolean = false) => {
    if (user && disableAutoShow) {
      localStorage.setItem(`onboarding_disabled_${user._id}`, "true");
    }
    setShowOnboarding(false);
  };

  const completedUnits = progress?.completedUnits || [];
  const lockedByCurriculum = new Set(
    (progress as { lockedUnitNumbers?: number[] } | null)?.lockedUnitNumbers ?? [],
  );
  const isBeta = user?.isBetaTester || accessibleUnits?.isBeta || false;
  const isAdmin = user?.role === "superadmin" || user?.role === "admin";

  const preferredLang = i18n.language === "de" ? "de" : "en";

  const getUnitRow = useCallback(
    (unitNumber: number): UnitMetadataRow | undefined => {
      if (!units) return undefined;
      const list = units as UnitMetadataRow[];
      return (
        list.find((u: UnitMetadataRow) => u.unitNumber === unitNumber && u.language === preferredLang) ??
        list.find((u: UnitMetadataRow) => u.unitNumber === unitNumber && u.language === "en") ??
        list.find((u: UnitMetadataRow) => u.unitNumber === unitNumber)
      );
    },
    [units, preferredLang]
  );

  const moduleNumberByUnit = useMemo(() => {
    const map = new Map<number, number>();
    if (!units || !dbModules) return map;

    const numberById = new Map<string, number>();
    const numberBySlug = new Map<string, number>();
    for (const mod of dbModules as DashboardModule[]) {
      if (typeof mod.moduleNumber !== "number" || !(mod.moduleNumber > 0)) continue;
      numberById.set(String(mod._id), mod.moduleNumber);
      if (mod.slug) numberBySlug.set(mod.slug, mod.moduleNumber);
    }

    const seen = new Set<number>();
    for (const row of units as UnitMetadataRow[]) {
      if (seen.has(row.unitNumber)) continue;
      seen.add(row.unitNumber);
      const resolved = getUnitRow(row.unitNumber);
      if (!resolved) continue;
      const fromFk = resolved.moduleMetadataId
        ? numberById.get(String(resolved.moduleMetadataId))
        : undefined;
      const fromSlug = resolved.moduleId ? numberBySlug.get(resolved.moduleId) : undefined;
      const moduleNumber = fromFk ?? fromSlug;
      if (typeof moduleNumber === "number") map.set(row.unitNumber, moduleNumber);
    }
    return map;
  }, [units, dbModules, getUnitRow]);

  // Bug-Fix: alle Einheiten aus der Metadaten-Query nehmen (nicht mehr nur die freigeschalteten).
  // Der "Locked"-Status wird pro Karte anhand von accessibleUnits.maxUnits ermittelt.
  const allUnitNumbers = useMemo(() => {
    if (!units) return [] as number[];
    const list = units as UnitMetadataRow[];
    const set = new Set<number>();
    for (const row of list) {
      if (row.language === preferredLang || row.language === "en") {
        set.add(row.unitNumber);
      }
    }
    if (progress?.currentUnit) set.add(progress.currentUnit);
    for (const c of completedUnits) set.add(c);
    return Array.from(set).sort((a, b) => a - b);
  }, [units, preferredLang, progress?.currentUnit, completedUnits]);

  const totalUnits = isBeta ? 1 : allUnitNumbers.length || 0;
  const sortedUnits = allUnitNumbers;

  const completedBadgeClass =
    "bg-[color:var(--blue)] text-[color:var(--secondary-foreground)] border-[color:var(--ink)]";
  const masteredBadgeClass = "bg-[color:var(--gold)] text-[color:var(--on-gold)] border-[color:var(--ink)] hover:bg-[color:var(--gold)]";

  const weeklyXp = dashboardStats?.weeklyProgress?.xpSum ?? 0;
  const weeklyXpTarget = dashboardStats?.weeklyGoal?.xpTarget ?? WEEKLY_XP_TARGET;
  const weeklyXpPercent = weeklyXpTarget > 0 ? Math.min(100, Math.round((weeklyXp / weeklyXpTarget) * 100)) : 0;
  const streakDays = dashboardStats?.activeDaysCurrentStreak ?? 0;

  const courseMasteryPercent = useMemo(() => {
    const total = totalUnits || 0;
    if (!total) return null;
    const completed = (dashboardStats?.completedUnits?.length ?? completedUnits.length) || 0;
    return Math.round((completed / total) * 100);
  }, [dashboardStats?.completedUnits?.length, completedUnits.length, totalUnits]);

  const practicePreviewWord = practicePreview?.word ?? null;
  const audioSamples = practicePreview?.audioSamples ?? [];
  const currentUnitMeta = getUnitRow(safeCurrentUnit);

  const previewWords = useMemo(() => {
    type PreviewWord = AudioSample & { featured?: boolean };
    const items: PreviewWord[] = [];
    if (practicePreviewWord) {
      items.push({
        id: practicePreviewWord.id,
        serbian: practicePreviewWord.serbian,
        translation: practicePreviewWord.translation,
        audioStorageId: null,
        featured: true,
      });
    }
    for (const sample of audioSamples as AudioSample[]) {
      if (items.some((w) => w.id === sample.id)) continue;
      items.push(sample);
    }
    return items.slice(0, 6);
  }, [practicePreviewWord, audioSamples]);

  const topLevelLibraryFolders = useMemo(() => {
    if (!libraryFolders) return [];
    return libraryFolders
      .filter((f: DashboardLibraryFolder) => !f.parentId)
      .slice(0, 4);
  }, [libraryFolders]);

  const topWishlist = useMemo(() => {
    if (!wishlistTop) return [];
    return wishlistTop.slice(0, 3);
  }, [wishlistTop]);

  if (authLoading || progressLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-7xl space-y-6">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-28 w-full" />
          <div className="grid sm:grid-cols-2 gap-3">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {showOnboarding && user && (
        <WelcomeOnboarding
          userName={user.name || user.email || t("common.there")}
          onClose={handleCloseOnboarding}
          language={displayLanguage}
        />
      )}

      <AnimatedPage className="pb-24">
        {showAnnouncementBanner && activeAnnouncement && (
          <AnimatedItem className="mb-4">
            <div className="rounded-[22px_18px_24px_18px] border-[2.5px] border-[color:var(--ink)] bg-[color:var(--gold-soft)] p-3 shadow-[var(--shadow-ink)] md:p-4">
              <div className="flex items-start gap-2 md:gap-3">
                <div className="flex-shrink-0 rounded-[14px] border-2 border-[color:var(--ink)] bg-[color:var(--gold)] p-1.5 md:p-2">
                  <Gift className="h-4 w-4 md:h-5 md:w-5 text-[color:var(--on-gold)]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2 mb-1 md:mb-2">
                    <h3 className="font-bold text-base md:text-lg text-foreground">{activeAnnouncement.title}</h3>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="flex-shrink-0"
                      onClick={handleDismissAnnouncementBanner}
                      aria-label={t("dashboard.betaBanner.dismissAria")}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  <p className="text-xs md:text-sm text-foreground/80 mb-1 md:mb-2">{activeAnnouncement.intro}</p>
                  <div className="rounded-[14px] border-2 border-[color:var(--ink)] bg-[color:var(--paper)] p-1.5 md:p-2">
                    <p className="text-xs md:text-sm text-muted-foreground whitespace-pre-wrap">
                      {activeAnnouncement.body}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </AnimatedItem>
        )}

        {/* Welcome-Header mit Status-Chips + XP-Progress */}
        <AnimatedItem className="mb-6 md:mb-8">
          <div className="lw-hero px-5 py-7 md:px-10 md:py-9">
            <HeroShapes className="lw-hero-shapes" />
            <div className="relative z-10 flex flex-col gap-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="relative inline-block max-w-full">
                  <h1 className="font-heading text-3xl font-extrabold leading-tight tracking-tight text-[color:var(--ink)] md:text-5xl">
                    {t("dashboard.welcome", { name: user.name?.split(" ")[0] || t("dashboard.welcomeFallbackName") })}
                  </h1>
                  <Squiggle />
                </div>
                <Link href="/progress">
                  <Button variant="outline" size="sm" className="self-start rounded-full sm:self-auto">
                    {t("dashboard.openProgress")}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
                <div className="rounded-[22px_18px_24px_18px] border-[2.5px] border-[color:var(--ink)] bg-[color:var(--paper)] px-4 py-4 shadow-[var(--shadow-ink)]">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="font-heading text-sm font-extrabold text-[color:var(--ink-soft)]">
                      {t("dashboard.header.weeklyGoal")}
                    </span>
                    <span className="font-heading text-lg font-black tabular-nums text-[color:var(--ink)]">
                      {weeklyXp}/{weeklyXpTarget} XP
                    </span>
                  </div>
                  <Progress value={weeklyXpPercent} indicatorClassName="bg-[color:var(--gold)]" />
                </div>

                <div className="flex items-center gap-3 rounded-[22px_18px_24px_18px] border-[2.5px] border-[color:var(--ink)] bg-[color:var(--paper)] px-4 py-4 shadow-[var(--shadow-ink)]">
                  <div className="grid h-[54px] w-[54px] shrink-0 place-items-center rounded-[18px_14px_18px_16px] border-2 border-[color:var(--ink)] bg-[color:var(--red-soft)]">
                    <FlameMark />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-heading text-sm font-extrabold text-[color:var(--ink-soft)]">
                      {t("dashboard.header.streak")}
                    </div>
                    <div className="flex items-baseline gap-1 leading-tight">
                      <span className="font-heading text-2xl font-black tabular-nums">{streakDays}</span>
                      <span className="text-sm font-bold text-[color:var(--ink-soft)]">
                        {t("dashboard.header.streakUnit")}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-[22px_18px_24px_18px] border-[2.5px] border-[color:var(--ink)] bg-[color:var(--paper)] px-4 py-4 shadow-[var(--shadow-ink)]">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="font-heading text-sm font-extrabold text-[color:var(--ink-soft)]">
                      {t("dashboard.header.courseMastery")}
                    </span>
                    <span className="font-heading text-lg font-black tabular-nums text-[color:var(--ink)]">
                      {courseMasteryPercent === null ? "—" : `${courseMasteryPercent}%`}
                    </span>
                  </div>
                  <Progress
                    value={courseMasteryPercent ?? 0}
                    indicatorClassName="bg-[color:var(--blue)]"
                  />
                </div>
              </div>
            </div>
          </div>
        </AnimatedItem>

        {/* Hero-Split: Weiterlernen · AI-Buddy */}
        <AnimatedItem interactive className="mb-5">
          <div className="grid gap-5 md:grid-cols-[1.55fr_1fr]">
            <Card className="relative overflow-hidden">
              <CoffeeScene className="pointer-events-none absolute right-4 top-4 hidden sm:block" />
              <CardHeader className="relative z-10 gap-2 pb-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-heading text-sm font-extrabold text-[color:var(--ink-soft)]">
                    {t("dashboard.hero.currentUnitEyebrow")}
                  </span>
                  <Badge>
                    {t("dashboard.unit", { number: safeCurrentUnit })}
                  </Badge>
                </div>
                <CardTitle className="max-w-[18ch] font-heading text-2xl font-extrabold leading-snug md:text-3xl">
                  {currentUnitMeta?.title ?? t("dashboard.tools.continue.descFallback", { number: safeCurrentUnit })}
                </CardTitle>
                {currentUnitMeta?.description && (
                  <CardDescription className="max-w-[46ch] text-base leading-relaxed">
                    {currentUnitMeta.description}
                  </CardDescription>
                )}
              </CardHeader>
              <CardContent className="relative z-10 flex flex-wrap items-center gap-3 pt-2">
                <Link href={`/unit/${safeCurrentUnit}`}>
                  <Button size="lg" className="gap-2">
                    <BookOpen className="h-4 w-4" />
                    {t("dashboard.hero.continueCta")}
                  </Button>
                </Link>
                <Link href={`/unit/${safeCurrentUnit}`}>
                  <Button size="lg" variant="outline" className="gap-2">
                    {t("dashboard.hero.overviewCta")}
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </Link>
              </CardContent>
            </Card>

            <Card className="relative overflow-hidden bg-[color:var(--blue-soft)]">
              <BrainMark className="pointer-events-none absolute right-4 top-4 h-16 w-20" />
              <CardHeader className="relative z-10 gap-1 pb-0 pr-24">
                <div className="font-heading text-sm font-extrabold text-[color:var(--ink-soft)]">
                  {t("dashboard.hero.buddyEyebrow")}
                </div>
                <CardTitle className="font-heading text-2xl font-extrabold leading-tight">
                  {t("dashboard.tools.buddy.title")}
                </CardTitle>
                <CardDescription className="text-[color:var(--ink)]">
                  {t("dashboard.hero.buddyDesc")}
                </CardDescription>
              </CardHeader>
              <CardContent className="relative z-10 mt-auto flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">
                    {t("dashboard.tools.buddy.chip.explanations")}
                  </Badge>
                  {hasChatAttachments && (
                    <Badge variant="secondary" className="gap-1">
                      <Paperclip className="h-3 w-3" />
                      {t("dashboard.tools.buddy.chip.upload")}
                    </Badge>
                  )}
                </div>
                <Link href="/chat">
                  <Button variant="red" className="w-full gap-2">
                    {t("dashboard.hero.buddyCta")}
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </AnimatedItem>

        {/* Sekundäre Aktionen: Quiz + Übersicht */}
        <AnimatedItem className="mb-6">
          <AnimatedStagger className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <AnimatedItem interactive>
              <Link href={`/vocabulary?mode=quiz&unit=${safeCurrentUnit}`}>
                <Card className="h-full cursor-pointer py-4 transition-transform hover:-translate-y-0.5">
                  <CardContent className="flex items-center gap-4 px-5">
                    <div className="grid h-[54px] w-[54px] shrink-0 place-items-center rounded-[18px_14px_18px_16px] border-2 border-[color:var(--ink)] bg-[color:var(--gold-soft)]">
                      <StarMark />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-heading text-lg font-extrabold">{t("dashboard.tools.quiz.title")}</p>
                      <p className="text-sm text-[color:var(--ink-soft)]">
                        {t("dashboard.tools.quiz.desc", { number: safeCurrentUnit })}
                      </p>
                    </div>
                    <ChevronRight className="h-5 w-5 shrink-0 text-[color:var(--ink-soft)]" />
                  </CardContent>
                </Card>
              </Link>
            </AnimatedItem>

            <AnimatedItem interactive>
              <Link href={`/vocabulary?mode=learn&unit=${safeCurrentUnit}`}>
                <Card className="h-full cursor-pointer py-4 transition-transform hover:-translate-y-0.5">
                  <CardContent className="flex items-center gap-4 px-5">
                    <div className="grid h-[54px] w-[54px] shrink-0 place-items-center rounded-[18px_14px_18px_16px] border-2 border-[color:var(--ink)] bg-[color:var(--red-soft)]">
                      <BookMark />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-heading text-lg font-extrabold">{t("dashboard.tools.vocabulary.title")}</p>
                      <p className="line-clamp-2 text-sm text-[color:var(--ink-soft)]">
                        {t("dashboard.tools.vocabulary.benefit")}
                      </p>
                    </div>
                    <ChevronRight className="h-5 w-5 shrink-0 text-[color:var(--ink-soft)]" />
                  </CardContent>
                </Card>
              </Link>
            </AnimatedItem>
          </AnimatedStagger>
        </AnimatedItem>

        {/* Praxis: Vokabel-Preview + Bibliothek */}
        <AnimatedItem className="mb-6">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 font-heading text-xl font-extrabold">
                    <SpeakerMark />
                    {t("dashboard.practicePreview.audio.title")}
                  </CardTitle>
                  <div className="flex shrink-0 gap-1.5">
                    <Link href={`/vocabulary?mode=learn&unit=${safeCurrentUnit}`}>
                      <Button size="sm" variant="outline" className="gap-1 rounded-full">
                        <BookOpen className="h-3 w-3" />
                        {t("dashboard.tools.vocabulary.learnCta")}
                      </Button>
                    </Link>
                    <Link href={`/vocabulary?mode=quiz&unit=${safeCurrentUnit}`}>
                      <Button size="sm" variant="outline" className="gap-1 rounded-full">
                        <Star className="h-3 w-3" />
                        {t("dashboard.tools.vocabulary.quizCta")}
                      </Button>
                    </Link>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="px-4 pb-4 pt-0">
                {practicePreview === undefined ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <Skeleton key={i} className="h-14 w-full" />
                    ))}
                  </div>
                ) : previewWords.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-3 text-center">
                    {t("dashboard.practicePreview.empty")}
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {previewWords.map((w) => {
                      const isLoading = loadingAudioId === w.id;
                      const isPlaying = playingAudioId === w.id;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() =>
                            play({
                              vocabularyId: w.id,
                              serbianWord: w.serbian,
                              unitNumber: safeCurrentUnit,
                              audioStorageId: w.audioStorageId,
                            })
                          }
                          disabled={Boolean(loadingAudioId) && loadingAudioId !== w.id}
                          className={`min-w-0 rounded-[16px_14px_18px_14px] border-2 border-[color:var(--ink)] p-2.5 text-left transition-colors hover:bg-[color:var(--gold-soft)] ${
                            w.featured ? "bg-[color:var(--red-soft)]" : "bg-[color:var(--bg)]"
                          }`}
                        >
                          <div className="flex items-start gap-1.5">
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-heading text-base font-extrabold">{w.serbian}</span>
                              {w.translation && (
                                <span className="block truncate text-xs text-[color:var(--ink-soft)]">
                                  {w.translation}
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 shrink-0">
                              {isLoading ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <SpeakerMark className="h-4 w-4" />
                              )}
                            </span>
                          </div>
                          {isPlaying && (
                            <span className="mt-0.5 block text-[10px] font-bold text-[color:var(--red-deep)]">
                              {t("common.playing")}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {hasLibraryAccess ? (
              <Link href="/library">
                <Card className="h-full cursor-pointer transition-transform hover:-translate-y-0.5">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="flex items-center gap-2 font-heading text-xl font-extrabold">
                        <HardDrive className="h-5 w-5 text-[color:var(--blue)]" />
                        {t("dashboard.tools.library.title")}
                      </CardTitle>
                      <ChevronRight className="h-5 w-5 text-[color:var(--ink-soft)]" />
                    </div>
                    {libraryHubStats && (
                      <CardDescription className="text-xs mt-1">
                        {t("dashboard.libraryPreview.stats", {
                          chats: libraryHubStats.chatSessionCount,
                          docs: libraryHubStats.documentCount,
                        })}
                      </CardDescription>
                    )}
                  </CardHeader>
                  <CardContent className="px-4 pb-4 pt-0">
                    <div className="min-h-[7.5rem] space-y-1 rounded-[16px] border-2 border-[color:var(--ink)] bg-[color:var(--bg)] p-2">
                      {libraryHubStats === undefined ? (
                        <Skeleton className="h-20 w-full" />
                      ) : topLevelLibraryFolders.length > 0 ? (
                        topLevelLibraryFolders.map((folder: DashboardLibraryFolder) => (
                          <div
                            key={folder._id}
                            className="flex items-center gap-2 rounded-[12px] bg-[color:var(--paper)] px-2 py-1.5 text-xs"
                          >
                            <Folder className="h-3.5 w-3.5 shrink-0 text-[color:var(--blue)]" />
                            <span className="truncate font-medium">{folder.name}</span>
                          </div>
                        ))
                      ) : (
                        <div className="flex flex-col items-center justify-center py-4 text-center text-xs text-muted-foreground">
                          <ChatBubbleMark className="mb-1.5 h-6 w-6 opacity-70" />
                          <p>{t("dashboard.libraryPreview.emptyFolders")}</p>
                        </div>
                      )}
                      {hasKnowledgeRack && libraryHubStats && libraryHubStats.documentCount > 0 && (
                        <div className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs bg-background/80 border-t border-border/50 mt-1 pt-2">
                          <FileText className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          <span className="truncate">
                            {t("dashboard.libraryPreview.documents", { count: libraryHubStats.documentCount })}
                          </span>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ) : (
              <Card className="h-full border-dashed">
                <CardHeader className="pb-2">
                  <div className="flex items-center gap-2">
                    <CardTitle className="flex items-center gap-2 font-heading text-xl font-extrabold">
                      <HardDrive className="h-5 w-5 text-[color:var(--ink-soft)]" />
                      {t("dashboard.tools.library.title")}
                    </CardTitle>
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                      {t("dashboard.tools.library.comingSoon")}
                    </Badge>
                  </div>
                  <CardDescription className="text-xs mt-1">
                    {t("dashboard.tools.library.benefit")}
                  </CardDescription>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0">
                  <div className="space-y-1 rounded-[16px] border-2 border-dashed border-[color:var(--ink)] bg-[color:var(--bg)] p-2 opacity-80">
                    {(["demo1", "demo2", "demo3"] as const).map((key) => (
                      <div key={key} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs">
                        <Folder className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <span className="truncate text-muted-foreground">
                          {t(`dashboard.libraryPreview.${key}`)}
                        </span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </AnimatedItem>

        {/* Alle Einheiten - jetzt wirklich alle */}
        <AnimatedItem className="mb-6">
          {sortedUnits.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title={t("dashboard.emptyLearning.title")}
              description={t("dashboard.emptyLearning.desc")}
              action={{
                label: t("dashboard.emptyLearning.actionStartFirstUnit"),
                href: "/unit/1",
              }}
            />
          ) : (
            <Card>
              <CardHeader className="pb-4">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                  <div>
                    <CardTitle className="font-heading text-2xl font-extrabold md:text-3xl">
                      {t("dashboard.allUnitsCount", { count: sortedUnits.length })}
                    </CardTitle>
                    <CardDescription className="text-sm">{t("dashboard.allUnitsDesc")}</CardDescription>
                  </div>
                  <Link href="/units">
                    <Button variant="outline" size="sm" className="self-start rounded-full">
                      {t("dashboard.allUnitsOpenPage")}
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </CardHeader>
              <CardContent>
                <AnimatedStagger className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {sortedUnits.map((unitNum) => {
                    const unit = getUnitRow(unitNum);
                    const isCompleted = completedUnits.includes(unitNum);
                    const isCurrent = unitNum === progress?.currentUnit;
                    const isMastered = masteredUnits?.includes(unitNum);
                    const isLockedByCurriculum = !isAdmin && lockedByCurriculum.has(unitNum);
                    const isLocked =
                      isLockedByCurriculum ||
                      (isBeta && unitNum > (accessibleUnits?.maxUnits ?? 0));
                    const notStarted = !isCompleted && !isCurrent && !isLocked;
                    const moduleNumber = moduleNumberByUnit.get(unitNum);
                    const moduleBadge =
                      typeof moduleNumber === "number" ? (
                        <Badge variant="outline" className="text-xs">
                          {t("units.module", { number: moduleNumber })}
                        </Badge>
                      ) : null;

                    if (isLocked) {
                      return (
                        <AnimatedItem key={unitNum}>
                          <div className="h-full rounded-[22px_18px_24px_18px] border-[2.5px] border-dashed border-[color:var(--ink)] bg-[color:var(--bg)] p-4 opacity-80">
                            <div className="mb-2 flex flex-wrap items-center gap-2">
                              {moduleBadge}
                              <Badge variant="outline">{t("dashboard.unit", { number: unitNum })}</Badge>
                              <LockMark />
                              <span className="text-xs text-muted-foreground font-medium">
                                {t("dashboard.locked")}
                              </span>
                            </div>
                            <p className="font-medium text-muted-foreground leading-snug">{unit?.title}</p>
                            {unit?.description && (
                              <p className="text-xs text-muted-foreground/80 mt-1 line-clamp-2">
                                {unit.description}
                              </p>
                            )}
                          </div>
                        </AnimatedItem>
                      );
                    }

                    return (
                      <AnimatedItem key={unitNum} interactive>
                        <Link href={`/unit/${unitNum}`}>
                          <div
                            className={`flex h-full min-h-[210px] flex-col rounded-[22px_18px_24px_18px] border-[2.5px] border-[color:var(--ink)] p-4 transition-transform hover:-translate-y-0.5 ${
                              isCurrent
                                ? "bg-[color:var(--gold-soft)] shadow-[3px_3px_0_var(--ink)]"
                                : isMastered
                                  ? "bg-[color:var(--gold-soft)]"
                                  : isCompleted
                                    ? "bg-[color:var(--blue-soft)]"
                                    : "bg-[color:var(--paper)]"
                            }`}
                          >
                            <div className="flex items-center gap-2 mb-2 flex-wrap">
                              {moduleBadge}
                              <Badge variant={isCurrent ? "default" : "outline"} className="text-xs">
                                {t("dashboard.unit", { number: unitNum })}
                              </Badge>
                              {isMastered && (
                                <Badge className={masteredBadgeClass}>
                                  <StarMark className="mr-1 h-3 w-3" />
                                  {t("common.mastered")}
                                </Badge>
                              )}
                              {isCompleted && !isMastered && (
                                <Badge className={completedBadgeClass}>{t("dashboard.completedBadge")}</Badge>
                              )}
                              {isCurrent && !isCompleted && (
                                <span className="text-xs font-extrabold text-[color:var(--red-deep)]">
                                  {t("dashboard.currentLessonBadge")}
                                </span>
                              )}
                              {notStarted && (
                                <Badge variant="outline" className="text-xs text-muted-foreground">
                                  {t("dashboard.unitStatus.notStarted")}
                                </Badge>
                              )}
                            </div>
                            <p className="font-semibold leading-snug mb-1">{unit?.title}</p>
                            {unit?.description && (
                              <p className="text-xs text-muted-foreground line-clamp-2 flex-1">
                                {unit.description}
                              </p>
                            )}
                            <div className="mt-3">
                              <Button
                                variant={isCurrent ? "default" : "outline"}
                                size="sm"
                                className="pointer-events-none w-full"
                              >
                                {isCompleted
                                  ? t("dashboard.review")
                                  : isCurrent
                                    ? t("dashboard.continue")
                                    : t("dashboard.start")}
                              </Button>
                            </div>
                          </div>
                        </Link>
                      </AnimatedItem>
                    );
                  })}
                </AnimatedStagger>
              </CardContent>
            </Card>
          )}
        </AnimatedItem>

        {/* Community-Sektion: Leaderboard · Wunschliste · Feedback */}
        <AnimatedItem>
          <div className="mb-4 flex flex-wrap items-baseline gap-2">
            <h2 className="font-heading text-2xl font-extrabold text-[color:var(--ink)]">
              {t("dashboard.community.title")}
            </h2>
            <span className="text-sm text-[color:var(--ink-soft)]">
              {t("dashboard.community.subtitle")}
            </span>
          </div>

          <AnimatedStagger className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {/* Top-5 Leaderboard */}
            <AnimatedItem>
              <Card className="flex h-full flex-col">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-2 font-heading text-lg font-extrabold">
                      <TrophyMark className="h-6 w-6" />
                      {t("dashboard.community.leaderboard.title")}
                    </CardTitle>
                    <Badge variant="outline" className="text-[10px] font-normal">
                      {t("dashboard.community.leaderboard.periodChip")}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 flex-1 flex flex-col">
                  {leaderboardTop5 === undefined ? (
                    <div className="space-y-1.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Skeleton key={i} className="h-8 w-full" />
                      ))}
                    </div>
                  ) : leaderboardTop5.entries.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center py-4 text-center">
                      <TrophyMark className="mb-2 h-8 w-8 opacity-70" />
                      <p className="text-sm font-medium">
                        {t("dashboard.community.leaderboard.emptyTitle")}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {t("dashboard.community.leaderboard.emptyDesc")}
                      </p>
                      <div className="mt-3 flex w-full items-center gap-2 text-[11px] text-muted-foreground">
                        <span className="h-px flex-1 bg-border" />
                        <span>{t("dashboard.community.leaderboard.goalLine", { xp: WEEKLY_XP_TARGET })}</span>
                        <span className="h-px flex-1 bg-border" />
                      </div>
                    </div>
                  ) : (
                    <>
                      <ul className="space-y-1 flex-1">
                        {leaderboardTop5.entries.flatMap((entry: DashboardLeaderboardEntry, index: number) => {
                          const showGoalLine =
                            entry.xp < WEEKLY_XP_TARGET &&
                            (index === 0 || leaderboardTop5.entries[index - 1].xp >= WEEKLY_XP_TARGET);
                          const row = (
                          <li
                            key={`${entry.rank}-${entry.nickname}`}
                            className={`flex items-center gap-2 rounded-[12px] px-2 py-1.5 text-sm ${
                              entry.isYou
                                ? "border-2 border-[color:var(--ink)] bg-[color:var(--red-soft)]"
                                : "bg-[color:var(--bg)]"
                            }`}
                          >
                            <RankPill rank={entry.rank} />
                            {entry.avatarUrl ? (
                              <img
                                src={entry.avatarUrl}
                                alt=""
                                className="h-6 w-6 rounded-full object-cover shrink-0"
                              />
                            ) : (
                              <div className="h-6 w-6 rounded-full bg-muted shrink-0" />
                            )}
                            <span className="truncate font-medium text-xs flex-1">
                              {entry.nickname}
                            </span>
                            <span className="text-xs tabular-nums text-muted-foreground shrink-0">
                              {entry.xp.toLocaleString()} XP
                            </span>
                          </li>
                          );
                          const goalLine = (
                            <li
                              key="weekly-goal"
                              className="flex items-center gap-2 py-1 text-[11px] text-muted-foreground"
                            >
                              <span className="h-px flex-1 bg-border" />
                              <span>{t("dashboard.community.leaderboard.goalLine", { xp: WEEKLY_XP_TARGET })}</span>
                              <span className="h-px flex-1 bg-border" />
                            </li>
                          );
                          const goalAfter =
                            index === leaderboardTop5.entries.length - 1 && entry.xp >= WEEKLY_XP_TARGET;
                          return showGoalLine ? [goalLine, row] : goalAfter ? [row, goalLine] : [row];
                        })}
                      </ul>
                      {leaderboardTop5.self && !leaderboardTop5.self.isInTopTen && (
                        <div className="mt-2 pt-2 border-t border-dashed border-border">
                          <div className="flex items-center gap-2 rounded-[12px] bg-[color:var(--red-soft)] px-2 py-1.5 text-xs">
                            <RankPill rank={leaderboardTop5.self.rank} />
                            <span className="truncate flex-1 font-medium">
                              {t("dashboard.community.leaderboard.yourRank", {
                                rank: leaderboardTop5.self.rank,
                                xp: leaderboardTop5.self.xp.toLocaleString(),
                              })}
                            </span>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                  <Link href="/leaderboards" className="block mt-3">
                    <Button variant="link" size="sm" className="h-auto p-0 text-primary">
                      {t("dashboard.community.leaderboard.viewAll")}
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            </AnimatedItem>

            {/* Wunschliste */}
            <AnimatedItem>
              <Card className="flex h-full flex-col">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-2 font-heading text-lg font-extrabold">
                      <BulbMark className="h-6 w-6" />
                      {t("dashboard.community.wishlist.title")}
                    </CardTitle>
                    <Badge variant="outline" className="text-[10px] font-normal">
                      {t("dashboard.community.wishlist.chip")}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 flex-1 flex flex-col">
                  {wishlistTop === undefined ? (
                    <div className="space-y-1.5 flex-1">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <Skeleton key={i} className="h-10 w-full" />
                      ))}
                    </div>
                  ) : topWishlist.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center py-4 text-center">
                      <BulbMark className="mb-2 h-8 w-8 opacity-70" />
                      <p className="text-sm font-medium">
                        {t("dashboard.community.wishlist.emptyTitle")}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {t("dashboard.community.wishlist.emptyDesc")}
                      </p>
                    </div>
                  ) : (
                    <ul className="space-y-1.5 flex-1">
                      {topWishlist.map((item: DashboardWishlistItem) => {
                        const status = wishlistStatusToken(item.status as WishlistStatus);
                        return (
                          <li key={item._id}>
                            <Link href={`/wishlist/${item._id}`}>
                              <div className="flex items-start gap-2 rounded-[14px] border-2 border-transparent bg-[color:var(--bg)] px-2 py-1.5 transition-colors hover:border-[color:var(--ink)]">
                                <div className="flex min-w-[2.25rem] shrink-0 flex-col items-center gap-0.5 rounded-[10px] border-2 border-[color:var(--ink)] bg-[color:var(--paper)] px-1.5 py-1">
                                  <ChevronUp className="h-3 w-3 text-[color:var(--red)]" />
                                  <span className="text-[11px] font-semibold tabular-nums leading-none">
                                    {item.upvoteCount ?? 0}
                                  </span>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-medium truncate leading-tight">
                                    {item.title}
                                  </p>
                                  <span
                                    className={`inline-block mt-1 text-[10px] px-1.5 py-0.5 rounded border ${status.className}`}
                                  >
                                    {t(status.key)}
                                  </span>
                                </div>
                              </div>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  <div className="mt-3 flex items-center gap-2">
                    <Link href="/wishlist/new" className="flex-1">
                      <Button size="sm" variant="outline" className="w-full h-8 text-xs">
                        {t("dashboard.community.wishlist.submitCta")}
                      </Button>
                    </Link>
                    <Link href="/wishlist">
                      <Button variant="link" size="sm" className="h-auto p-0 text-primary text-xs">
                        {t("dashboard.community.wishlist.viewAll")}
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </AnimatedItem>

            {/* Feedback-CTA */}
            <AnimatedItem>
              <Card className="flex h-full flex-col bg-[color:var(--red-soft)]">
                <CardHeader className="pb-2">
                  <div className="flex items-center gap-2">
                    <ChatBubbleMark className="h-6 w-6" />
                    <CardTitle className="font-heading text-lg font-extrabold">
                      {t("dashboard.community.feedback.title")}
                    </CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 flex-1 flex flex-col">
                  <p className="text-xs text-muted-foreground leading-relaxed flex-1">
                    {t("dashboard.community.feedback.desc")}
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-3 mb-3">
                    <Badge variant="secondary" className="text-[10px] font-normal">
                      {t("dashboard.community.feedback.chip.bug")}
                    </Badge>
                    <Badge variant="secondary" className="text-[10px] font-normal">
                      {t("dashboard.community.feedback.chip.idea")}
                    </Badge>
                    <Badge variant="secondary" className="text-[10px] font-normal">
                      {t("dashboard.community.feedback.chip.question")}
                    </Badge>
                  </div>
                  <Link href="/feedback">
                    <Button variant="red" className="h-8 w-full gap-1.5 text-xs">
                      {t("dashboard.community.feedback.cta")}
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            </AnimatedItem>
          </AnimatedStagger>
        </AnimatedItem>
      </AnimatedPage>
    </>
  );
}

function RankPill({ rank }: { rank: number }) {
  const base =
    "h-6 w-6 rounded-full flex items-center justify-center text-[11px] font-bold flex-shrink-0 border";
  if (rank === 1) {
    return (
      <div className={`${base} border-[color:var(--ink)] bg-[color:var(--gold)] text-[color:var(--on-gold)]`} aria-label={`Rank ${rank}`}>
        <TrophyMark className="h-3.5 w-3.5" />
      </div>
    );
  }
  if (rank === 2) {
    return (
      <div
        className={`${base} border-[color:var(--ink)] bg-[color:var(--blue-soft)] text-[color:var(--ink)]`}
        aria-label={`Rank ${rank}`}
      >
        <TrophyMark className="h-3.5 w-3.5" />
      </div>
    );
  }
  if (rank === 3) {
    return (
      <div
        className={`${base} border-[color:var(--ink)] bg-[color:var(--red-soft)] text-[color:var(--ink)]`}
        aria-label={`Rank ${rank}`}
      >
        <TrophyMark className="h-3.5 w-3.5" />
      </div>
    );
  }
  return (
    <div className={`${base} border-[color:var(--ink)] bg-[color:var(--blue)] text-[color:var(--secondary-foreground)]`}>
      {rank}
    </div>
  );
}
