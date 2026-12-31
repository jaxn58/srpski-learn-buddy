import * as React from "react";
import { InDevelopmentMark, SparklesMark } from "@/components/illustrations/appMarks";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BrainMark } from "@/components/illustrations/BrainMark";
import {
  AttachmentsMark,
  AudioMark,
  CourseMark,
  EnergyMark,
  KnowledgeBaseMark,
  PlansMark,
  ProgressMark,
  VocabularyMark,
} from "@/components/illustrations/featureMarks";
import type { LandingCounts } from "./landingData";

const FEATURE_ICON_CLASS = "inline-block shrink-0 mb-2 h-[75px] w-[92px]";

export type HomeFeaturesTranslate = (
  key: string,
  options?: Record<string, any>,
) => string;

/**
 * Shared homepage features section for the hydrated page and the prerendered landing.
 * Markup, keys, and order match the current Home.tsx features block.
 */
export function HomeFeaturesSection(props: {
  t: HomeFeaturesTranslate;
  counts: LandingCounts;
  showWaitlist: boolean;
  betaPhaseActive: boolean;
}) {
  const { t, counts, showWaitlist, betaPhaseActive } = props;

  return (
    <section className="w-full">
      <div className="container py-16">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="mb-3 font-heading text-[22px] font-bold">
            {t("home.features.sectionTitle")}
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground">
            {t("home.features.sectionSubtitle")}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          <Card>
            <CardHeader>
              <CourseMark className={FEATURE_ICON_CLASS} />
              <CardTitle>{t("home.features.structuredPlan.title")}</CardTitle>
              <CardDescription>
                {showWaitlist
                  ? t("home.features.structuredPlan.descWaitlist")
                  : t("home.features.structuredPlan.desc", counts)}
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="bg-[color:var(--blue-soft)]">
            <CardHeader>
              <BrainMark className={FEATURE_ICON_CLASS} />
              <div className="mb-1 inline-flex w-fit items-center gap-1 text-sm font-semibold text-[color:var(--ink-soft)]">
                <SparklesMark className="h-3 w-3" /> {t("home.features.aiBuddyContext.badge")}
              </div>
              <CardTitle>{t("home.features.aiBuddyContext.title")}</CardTitle>
              <CardDescription>{t("home.features.aiBuddyContext.desc")}</CardDescription>
            </CardHeader>
          </Card>

          <Card className="relative overflow-hidden">
            <CardHeader>
              <KnowledgeBaseMark className={FEATURE_ICON_CLASS} />
              {betaPhaseActive && (
                <div className="mb-1 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-[color:var(--ink-soft)]">
                  <SparklesMark className="h-3 w-3 shrink-0" />
                  <InDevelopmentMark className="h-3 w-3 shrink-0" />
                  {t("home.features.knowledgeRack.devBadge")}
                </div>
              )}
              <CardTitle>{t("home.features.knowledgeRack.title")}</CardTitle>
              <CardDescription>{t("home.features.knowledgeRack.desc")}</CardDescription>
              {betaPhaseActive && (
                <p className="pt-1 text-sm text-muted-foreground">
                  {t("home.features.knowledgeRack.betaHint")}
                </p>
              )}
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <AttachmentsMark className={FEATURE_ICON_CLASS} />
              <CardTitle>{t("home.features.chatAttachments.title")}</CardTitle>
              <CardDescription>{t("home.features.chatAttachments.desc")}</CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <PlansMark className={FEATURE_ICON_CLASS} />
              <CardTitle>{t("home.features.flexiblePlans.title")}</CardTitle>
              <CardDescription>{t("home.features.flexiblePlans.desc")}</CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <EnergyMark className={FEATURE_ICON_CLASS} />
              <CardTitle>{t("home.features.aiEnergy.title")}</CardTitle>
              <CardDescription>{t("home.features.aiEnergy.desc")}</CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <VocabularyMark className={FEATURE_ICON_CLASS} />
              <CardTitle>{t("home.features.vocabulary.title")}</CardTitle>
              <CardDescription>
                {showWaitlist
                  ? t("home.features.vocabulary.descWaitlist")
                  : t("home.features.vocabulary.desc", counts)}
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <AudioMark className={FEATURE_ICON_CLASS} />
              <CardTitle>{t("home.features.audio.title")}</CardTitle>
              <CardDescription>{t("home.features.audio.desc")}</CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <ProgressMark className={FEATURE_ICON_CLASS} />
              <CardTitle>{t("home.features.gamification.title")}</CardTitle>
              <CardDescription>{t("home.features.gamification.desc")}</CardDescription>
            </CardHeader>
          </Card>
        </div>
      </div>
    </section>
  );
}
