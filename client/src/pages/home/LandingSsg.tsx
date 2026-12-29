import * as React from "react";
import type { LandingCounts, LandingModuleCard } from "./landingData";
import { FlagMark } from "../../components/illustrations/FlagMark";
import { BrainMark } from "../../components/illustrations/BrainMark";
import { IllustrationDefs } from "../../components/illustrations/IllustrationDefs";
import { HomeHeroShapes } from "../../components/illustrations/marks";

type TFunction = (key: string, options?: Record<string, any>) => string;

/**
 * SSR/SSG-safe landing page content for `/`.
 *
 * Important constraints:
 * - No browser APIs (window/localStorage)
 * - No Clerk components
 * - No runtime data fetching
 *
 * This component is used by the build-time prerender script to inject readable HTML
 * into `dist/public/landing.html`.
 */
export function LandingSsg(props: {
  t: TFunction;
  counts: LandingCounts;
  modules: LandingModuleCard[];
  showWaitlist: boolean;
}) {
  const { t, counts, modules, showWaitlist } = props;

  const heroDescriptionHtml = showWaitlist
    ? t("home.hero.descriptionWaitlist")
    : t("home.hero.description", counts);

  const modulesSubtitleHtml = showWaitlist
    ? t("home.units.subtitleWaitlist")
    : t("home.units.subtitle", counts);

  return (
    <div className="min-h-screen bg-background">
      <IllustrationDefs />
      <header className="lw-nav w-full">
        <div className="container py-3 sm:py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FlagMark className="h-10 w-10" title="Serbian AI Tutor" />
              <h1 className="hidden font-heading text-2xl font-extrabold text-[color:var(--ink)] sm:inline">
                {t("home.header.title")}
              </h1>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <a href="/sign-in" className="inline-flex">
                <span className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-[16px_14px_18px_14px] border-[2.5px] border-[color:var(--ink)] bg-[color:var(--red)] px-4 py-2 font-heading text-sm font-extrabold text-[color:var(--primary-foreground)] shadow-[3px_3px_0_var(--ink)]">
                  {t("home.header.login")}
                </span>
              </a>
            </div>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          <HomeHeroShapes />
          <div className="container relative z-10 py-12 sm:py-16 md:py-20">
          <div className="max-w-4xl mx-auto text-center space-y-6">
            <a href="#beta-registration" className="mb-4 inline-flex cursor-pointer items-center rounded-full border-2 border-[color:var(--ink)] bg-[color:var(--gold-soft)] px-4 py-2 font-heading text-sm font-extrabold text-[color:var(--ink)]">
              {t("home.hero.badge")}
            </a>

            <h2 className="font-heading text-3xl font-extrabold tracking-tight sm:text-4xl md:text-5xl lg:text-6xl">
              <span className="text-[color:var(--red-deep)]">
                {t("home.hero.title")}
              </span>
              <br />
              {t("home.hero.titleHighlight")}
            </h2>

            <p className="text-lg sm:text-xl md:text-2xl font-semibold text-foreground/80 max-w-2xl mx-auto">
              {t("home.hero.subtitle")}
            </p>

            <p
              className="text-base sm:text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto"
              dangerouslySetInnerHTML={{ __html: heroDescriptionHtml }}
            />

            <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto">
              {t("home.guarantee.line")}
            </p>

            <div className="flex flex-wrap gap-3 sm:gap-4 justify-center pt-4">
              <a
                href="/sign-in"
                className="inline-flex h-12 items-center justify-center whitespace-nowrap rounded-[16px_14px_18px_14px] border-[2.5px] border-[color:var(--ink)] bg-[color:var(--red)] px-6 font-heading text-base font-extrabold text-[color:var(--primary-foreground)] shadow-[3px_3px_0_var(--ink)] sm:px-8 sm:text-lg"
              >
                {t("home.header.login")}
              </a>
              <a
                href="#units"
                className="inline-flex h-12 items-center justify-center whitespace-nowrap rounded-[16px_14px_18px_14px] border-[2.5px] border-[color:var(--ink)] bg-[color:var(--paper)] px-6 font-heading text-base font-extrabold text-[color:var(--ink)] shadow-[3px_3px_0_var(--ink)] sm:px-8 sm:text-lg"
              >
                {t("home.hero.ctaSecondary")}
              </a>
            </div>
          </div>
          </div>
        </section>

        {/* Features (copy-heavy, good for SEO) */}
        <section className="w-full bg-background/50">
          <div className="container py-16">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-6">
              <div className="rounded-[26px_22px_28px_20px] border-[2.5px] border-[color:var(--ink)] bg-[color:var(--paper)] p-6 shadow-[var(--shadow-ink)]">
                <h3 className="font-semibold">{t("home.features.structuredPlan.title")}</h3>
                <p className="text-sm text-muted-foreground mt-2">
                  {showWaitlist
                    ? t("home.features.structuredPlan.descWaitlist")
                    : t("home.features.structuredPlan.desc", counts)}
                </p>
              </div>
              <div className="rounded-[26px_22px_28px_20px] border-[2.5px] border-[color:var(--ink)] bg-[color:var(--paper)] p-6 shadow-[var(--shadow-ink)]">
                <BrainMark className="mb-2 h-12 w-14" />
                <h3 className="font-semibold">{t("home.features.aiProfessor.title")}</h3>
                <p className="text-sm text-muted-foreground mt-2">{t("home.features.aiProfessor.desc")}</p>
              </div>
              <div className="rounded-[26px_22px_28px_20px] border-[2.5px] border-[color:var(--ink)] bg-[color:var(--paper)] p-6 shadow-[var(--shadow-ink)]">
                <h3 className="font-semibold">{t("home.features.gamification.title")}</h3>
                <p className="text-sm text-muted-foreground mt-2">{t("home.features.gamification.desc")}</p>
              </div>
              <div className="rounded-[26px_22px_28px_20px] border-[2.5px] border-[color:var(--ink)] bg-[color:var(--paper)] p-6 shadow-[var(--shadow-ink)]">
                <h3 className="font-semibold">{t("home.features.progress.title")}</h3>
                <p className="text-sm text-muted-foreground mt-2">{t("home.features.progress.desc")}</p>
              </div>
              <div className="rounded-[26px_22px_28px_20px] border-[2.5px] border-[color:var(--ink)] bg-[color:var(--paper)] p-6 shadow-[var(--shadow-ink)]">
                <h3 className="font-semibold">{t("home.features.vocabulary.title")}</h3>
                <p className="text-sm text-muted-foreground mt-2">
                  {showWaitlist ? t("home.features.vocabulary.descWaitlist") : t("home.features.vocabulary.desc", counts)}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Modules (DB-backed) */}
        <section id="units" className="w-full bg-background">
          <div className="container py-12 sm:py-16 md:py-20">
            <div className="max-w-7xl mx-auto">
              <div className="text-center space-y-4 mb-12">
                <h3 className="text-2xl sm:text-3xl md:text-4xl font-bold">{t("home.units.title")}</h3>
                <p
                  className="text-base sm:text-lg md:text-xl text-muted-foreground"
                  dangerouslySetInnerHTML={{ __html: modulesSubtitleHtml }}
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {modules.map((m) => (
                  <div key={m.id} className="rounded-[26px_22px_28px_20px] border-[2.5px] border-[color:var(--ink)] bg-[color:var(--paper)] p-6 shadow-[var(--shadow-ink)]">
                    <div className="text-sm font-semibold text-primary mb-1">
                      {t("home.units.module", { number: m.number })}
                    </div>
                    <div className="text-lg font-semibold">{m.title}</div>
                    <p className="text-sm text-muted-foreground mt-1">{m.description}</p>
                    <div className="mt-3 text-sm text-muted-foreground">
                      {t("home.units.lessonsPlaceholder")}
                    </div>
                    {m.units.length > 0 && (
                      <ul className="mt-2 space-y-1">
                        {m.units.map((unit) => (
                          <li key={unit.number} className="text-sm text-muted-foreground">
                            <span className="font-medium text-foreground/80">{unit.number}.</span>{" "}
                            {unit.titleEn}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>
      <footer className="w-full border-t-[2.5px] border-[color:var(--ink)] bg-[color:var(--nav)]">
        <div className="container py-8 space-y-3">
          <p className="text-center text-sm text-muted-foreground max-w-2xl mx-auto">
            {t("home.guarantee.line")}
          </p>
          <p className="text-center text-sm font-semibold text-muted-foreground">
            {t("home.footer.copyright", { year: new Date().getFullYear() })}
          </p>
        </div>
      </footer>
    </div>
  );
}

