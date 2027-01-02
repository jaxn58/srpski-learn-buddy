import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "wouter";
import { CourseMark } from "@/components/illustrations/featureMarks";
import { MasteryStarMark, UnitLockMark } from "@/components/illustrations/appMarks";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { AnimatedPage, AnimatedItem } from "@/components/AnimatedPage";
import { useEffect, useState, useMemo } from "react";
import { toast } from "sonner";
import {
  currentModuleNumberForUnit,
  visibleModuleCount,
} from "@/lib/learnModuleVisibility";

type UnitLockReason = "curriculum" | "plan" | "unavailable";

type UnitLockState = {
  unitNumber: number;
  locked: boolean;
  reason: UnitLockReason | null;
};

// Local shapes for Convex query results (return types are lost through
// TS2589 @ts-ignore workarounds in convex/modules.ts / convex/units.ts).
type DbModule = {
  _id: string;
  slug?: string;
  moduleNumber?: number;
  titleEn?: string;
  titleDe?: string;
  descriptionEn?: string;
  descriptionDe?: string;
};

type DbUnit = {
  unitNumber: number;
  language: string;
  title?: string;
  titleEn?: string;
  titleDe?: string;
  moduleId?: string;
  moduleMetadataId?: string;
  topics?: string[];
  topicsGerman?: string[];
};

type ModuleView = {
  id: string;
  number: number;
  titleEnglish: string;
  titleGerman: string;
  description: string;
  descriptionGerman: string;
  moduleMetadataId: string;
};

export default function Units() {
  const { user } = useAuth();
  const { t, i18n } = useTranslation();
  const [location] = useLocation();
  const progress = useQuery(api.progress.getUserProgress);
  const masteredUnits = useQuery(api.progress.getMasteredUnits, user ? undefined : "skip");
  const lockStates = useQuery(api.units.getUnitLockStates) as UnitLockState[] | undefined;
  const completedUnits = progress?.completedUnits || [];

  const lockByUnit = useMemo(() => {
    const map = new Map<number, boolean>();
    for (const row of lockStates ?? []) {
      map.set(row.unitNumber, row.locked);
    }
    return map;
  }, [lockStates]);

  // Load modules from database (new consolidated structure)
  const dbModules = useQuery(api.modules.getAllModulesConsolidated);
  
  // Load all units metadata from database
  const dbUnitsEn = useQuery(api.units.getAllUnitsMetadata, { language: "en" });
  const dbUnitsDe = useQuery(api.units.getAllUnitsMetadata, { language: "de" });
  
  // Extract module ID from hash (e.g., #module-foundation -> foundation)
  const hash = typeof window !== "undefined" ? window.location.hash : "";
  const moduleIdFromHash = hash.startsWith("#module-") ? hash.replace("#module-", "") : null;
  
  // State for controlled accordion
  const [openModule, setOpenModule] = useState<string | undefined>(
    moduleIdFromHash ? `module-${moduleIdFromHash}` : undefined
  );
  const [extraModules, setExtraModules] = useState(0);

  // Use DB modules only
  const modules = useMemo(() => {
    if (!dbModules || dbModules.length === 0) {
      return [];
    }
    
    return (dbModules as DbModule[]).map((dbModule: DbModule) => ({
      id: dbModule.slug || "",
      number: dbModule.moduleNumber || 0,
      titleEnglish: dbModule.titleEn || "",
      titleGerman: dbModule.titleDe || "",
      description: dbModule.descriptionEn || "",
      descriptionGerman: dbModule.descriptionDe || "",
      moduleMetadataId: dbModule._id,
    }));
  }, [dbModules]);

  // Map units by module slug/moduleId
  const unitsByModule = useMemo(() => {
    const result: Record<string, Array<{
      number: number;
      title: string;
      titleEnglish: string;
      titleGerman: string;
      topics: string[];
      topicsGerman: string[];
    }>> = {};

    // If no database units available, return empty (will use fallback)
    if (!dbUnitsEn || dbUnitsEn.length === 0) {
      return result;
    }

    // Group units by moduleId (old structure) or moduleMetadataId (new structure)
    (dbUnitsEn as DbUnit[]).forEach((unitEn: DbUnit) => {
      const unitDe = (dbUnitsDe as DbUnit[] | undefined)?.find((u: DbUnit) => u.unitNumber === unitEn.unitNumber);
      
      // Try to find the module slug for this unit
      // First check if we have a moduleMetadataId
      let moduleSlug: string | undefined;
      
      if (unitEn.moduleMetadataId && dbModules) {
        const module = (dbModules as DbModule[]).find((m: DbModule) => m._id === unitEn.moduleMetadataId);
        moduleSlug = module?.slug;
      } else if (unitEn.moduleId) {
        // Fallback to old moduleId structure
        moduleSlug = unitEn.moduleId;
      }

      if (!moduleSlug) {
        return;
      }

      if (!result[moduleSlug]) {
        result[moduleSlug] = [];
      }

      // Check if unit already exists (avoid duplicates)
      const exists = result[moduleSlug].find(u => u.number === unitEn.unitNumber);
      if (!exists) {
        result[moduleSlug].push({
          number: unitEn.unitNumber,
          title: unitEn.title ?? "",
          titleEnglish: unitEn.title ?? "",
          titleGerman: unitDe?.title || unitEn.title || "",
          topics: unitEn.topics || [],
          topicsGerman: unitDe?.topics || unitEn.topics || [],
        });
      }
    });

    // Sort units by number within each module
    Object.keys(result).forEach(moduleSlug => {
      result[moduleSlug].sort((a, b) => a.number - b.number);
    });

    return result;
  }, [dbUnitsEn, dbUnitsDe, dbModules]);

  const modulesWithUnits = useMemo(
    () => modules.filter((module) => (unitsByModule[module.id] || []).length > 0),
    [modules, unitsByModule],
  );

  const currentUnitNumber =
    typeof progress?.currentUnit === "number" &&
    Number.isFinite(progress.currentUnit) &&
    progress.currentUnit > 0
      ? progress.currentUnit
      : 1;

  const currentModuleNumber = currentModuleNumberForUnit(
    modulesWithUnits.map((module) => ({
      number: module.number,
      unitNumbers: (unitsByModule[module.id] || []).map((unit) => unit.number),
    })),
    currentUnitNumber,
  );

  const hashModuleNumber = moduleIdFromHash
    ? (modulesWithUnits.find((module) => module.id === moduleIdFromHash)?.number ?? null)
    : null;

  const shownModuleCount = visibleModuleCount(
    modulesWithUnits.map((module) => module.number),
    currentModuleNumber,
    extraModules,
    hashModuleNumber,
  );
  const visibleModules = modulesWithUnits.slice(0, shownModuleCount);
  const canShowMoreModules = shownModuleCount < modulesWithUnits.length;

  // Calculate module progress based on database units
  const getModuleProgressFromDB = (moduleId: string, completedUnits: number[]) => {
    const moduleUnits = unitsByModule[moduleId] || [];
    const completed = moduleUnits.filter(unit => completedUnits.includes(unit.number)).length;
    const total = moduleUnits.length;
    const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { completed, total, percentage };
  };

  // Update open module when hash changes
  useEffect(() => {
    const handleHashChange = () => {
      const newHash = window.location.hash;
      const newModuleId = newHash.startsWith("#module-") ? newHash.replace("#module-", "") : null;
      if (newModuleId) {
        setOpenModule(`module-${newModuleId}`);
        // Scroll to the module after a short delay to ensure it's rendered
        setTimeout(() => {
          const element = document.getElementById(`module-card-${newModuleId}`);
          if (element) {
            element.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }, 100);
      }
    };

    window.addEventListener("hashchange", handleHashChange);
    // Also check on mount
    handleHashChange();

    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const locked = params.get("locked");
    if (!locked) return;
    const parsed = Number(locked);
    const number = Number.isFinite(parsed) ? parsed : locked;
    const reason = params.get("reason");
    const key: UnitLockReason =
      reason === "plan" || reason === "unavailable" ? reason : "curriculum";
    toast.info(t(`units.lockedRedirect.${key}`, { number }));
    params.delete("locked");
    params.delete("reason");
    const qs = params.toString();
    const hash = window.location.hash;
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${qs ? `?${qs}` : ""}${hash}`,
    );
  }, [t]);

  return (
    <AnimatedPage>
      <div className="space-y-8">
        <div className="space-y-6">
          {lockStates !== undefined && visibleModules.map((module: ModuleView) => {
            const moduleUnits = unitsByModule[module.id] || [];
            
            // Calculate progress from DB units
            const moduleProgress = getModuleProgressFromDB(module.id, completedUnits);
            
            const isUnitLocked = (unitNumber: number) => lockByUnit.get(unitNumber) !== false;
            const isModuleLocked = moduleUnits.every((unit) => isUnitLocked(unit.number));
            
            // Get module title and description based on language
            const moduleTitle = i18n.language === "de" ? module.titleGerman : module.titleEnglish;
            const moduleDescription = i18n.language === "de" ? module.descriptionGerman : module.description;
            const isOpen = openModule === `module-${module.id}`;

            return (
              <AnimatedItem key={`module-${module.number}-${module.id}`}>
                <Card 
                id={`module-card-${module.id}`}
                className={
                  isModuleLocked
                    ? "border-dashed opacity-60"
                    : ""
                }
              >
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-2xl mb-2">{moduleTitle}</CardTitle>
                      <CardDescription className="text-base">
                        {moduleDescription}
                      </CardDescription>
                    </div>

                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <Badge variant="outline" className="bg-muted/30 px-2 py-1 text-sm">
                        {t("units.module", { number: module.number })}
                      </Badge>
                      {isModuleLocked && (
                        <Badge variant="outline" className="gap-1 bg-muted/20 px-2 py-1 text-sm text-[color:var(--ink-soft)]">
                          <UnitLockMark className="h-3 w-3" />
                          {t("units.locked")}
                        </Badge>
                      )}
                    </div>
                  </div>
                  
                  {/* Module Progress */}
                  {!isModuleLocked && (
                    <div className="mt-4 space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">
                          {t("units.moduleProgress", { 
                            completed: moduleProgress.completed, 
                            total: moduleProgress.total 
                          })}
                        </span>
                        <span className="font-semibold text-primary">
                          {moduleProgress.percentage}%
                        </span>
                      </div>
                      <Progress value={moduleProgress.percentage} />
                    </div>
                  )}
                </CardHeader>
                
                <CardContent>
                  <Accordion 
                    type="single" 
                    collapsible 
                    className="w-full"
                    value={openModule === `module-${module.id}` ? `module-${module.id}` : undefined}
                    onValueChange={(value) => {
                      setOpenModule(value);
                      // Update hash when accordion is opened/closed
                      if (value === `module-${module.id}`) {
                        window.history.replaceState(null, "", `#module-${module.id}`);
                      } else if (openModule === `module-${module.id}`) {
                        window.history.replaceState(null, "", location);
                      }
                    }}
                  >
                    <AccordionItem value={`module-${module.id}`} className="border-none">
                      <AccordionTrigger className="min-h-11 rounded-[10px] border border-[color:var(--line-soft)] bg-muted/10 px-4 py-3 transition-colors hover:bg-muted/20 hover:no-underline">
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-semibold text-foreground">
                            {t("units.label")}
                          </span>
                          <span className="text-sm text-muted-foreground">
                            {t("units.lessons", { count: moduleUnits.length })}
                          </span>
                          <span className="text-sm text-muted-foreground">•</span>
                          <span className="text-sm text-muted-foreground">
                            {isOpen ? t("units.hide") : t("units.show")}
                          </span>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent>
                        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
                          {moduleUnits.map((unit) => {
                            const locked = isUnitLocked(unit.number);
                            const isCurrent = progress?.currentUnit === unit.number;
                            const isCompleted = completedUnits.includes(unit.number);
                            const isMastered = masteredUnits?.includes(unit.number);
                            const topics =
                              (i18n.language === "de" ? unit.topicsGerman : unit.topics) || [];
                            const title =
                              i18n.language === "de" ? unit.titleGerman : unit.titleEnglish;

                            const CardWrapper = locked ? "div" : Link;
                            const cardProps = locked
                              ? {}
                              : ({ href: `/unit/${unit.number}` } as any);

                            return (
                              <CardWrapper key={unit.number} {...cardProps}>
                                <Card
                                  className={`h-full transition-all ${
                                    locked
                                      ? "opacity-60 cursor-not-allowed border-dashed"
                                      : isCurrent
                                        ? "lw-current-unit cursor-pointer border-2 border-[color:var(--red)] bg-[color:var(--paper)] hover:border-[color:var(--red)]"
                                        : "cursor-pointer hover:border-[color:var(--blue)]"
                                  }`}
                                >
                                  <CardHeader className="space-y-1">
                                    <div className="flex items-center gap-2">
                                      <Badge variant={isCurrent ? "default" : "outline"}>
                                        {t("units.lesson", { number: unit.number })}
                                      </Badge>
                                      {isCompleted && !locked && (
                                        <Badge className="border-[color:var(--primary)] bg-[color:var(--primary)] text-primary-foreground">
                                          {t("dashboard.completedBadge")}
                                        </Badge>
                                      )}
                                      {isMastered && !locked && (
                                        <Badge className="border-[color:var(--gold)] bg-[color:var(--gold)] text-[color:var(--on-gold)] hover:bg-[color:var(--gold)]">
                                          <MasteryStarMark className="mr-1 h-3 w-3" />
                                          {t("common.mastered")}
                                        </Badge>
                                      )}
                                      {isCurrent && !isCompleted && !locked && (
                                        <span className="lw-current-unit-label text-sm">{t("dashboard.currentLessonBadge")}</span>
                                      )}
                                      {locked && (
                                        <Badge variant="outline" className="gap-1 text-[color:var(--ink-soft)]">
                                          <UnitLockMark className="h-3 w-3" />
                                          {t("units.locked")}
                                        </Badge>
                                      )}
                                    </div>
                                    <CardTitle className="text-lg">{title}</CardTitle>
                                    <CardDescription className="text-sm text-muted-foreground">
                                      {i18n.language === "de" ? unit.titleGerman : unit.titleEnglish}
                                    </CardDescription>
                                  </CardHeader>
                                  <CardContent className="space-y-2">
                                    <ul className="space-y-1 text-sm text-muted-foreground">
                                      {topics.slice(0, 3).map((topic, idx) => (
                                        <li key={idx} className="flex items-start gap-2">
                                          <span className="text-primary mt-1">•</span>
                                          <span>{topic}</span>
                                        </li>
                                      ))}
                                    </ul>
                                    {locked && (
                                      <div className="flex items-center gap-2 rounded-[10px] border border-[color:var(--line-soft)] bg-[color:var(--bg)] p-2 text-sm text-[color:var(--ink-soft)]">
                                        <CourseMark className="h-4 w-4" scale={1.31} />
                                        <span>{t("units.unlockBeta")}</span>
                                      </div>
                                    )}
                                  </CardContent>
                                </Card>
                              </CardWrapper>
                            );
                          })}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>
                </CardContent>
              </Card>
              </AnimatedItem>
            );
          })}
          {lockStates !== undefined && canShowMoreModules && (
            <div>
              <Button
                type="button"
                variant="link"
                className="h-11 px-0 text-[15px] font-semibold text-[color:var(--blue)] no-underline hover:no-underline"
                onClick={() => setExtraModules((count) => count + 1)}
              >
                {t("units.showMore")}
              </Button>
            </div>
          )}
        </div>
      </div>
    </AnimatedPage>
  );
}
