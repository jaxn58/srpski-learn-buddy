import { ConvexHttpClient } from "convex/browser";
import * as dotenv from "dotenv";
import * as fs from "node:fs";
import * as path from "node:path";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import i18n from "i18next";

import { api } from "../convex/_generated/api";
import { LandingSsg } from "../client/src/pages/home/LandingSsg";
import { buildLandingModuleCards, computeLandingCounts } from "../client/src/pages/home/landingData";

/**
 * Initialise a standalone i18next instance for Node.js (build-time).
 * The client-side i18n uses HttpBackend which requires a running HTTP server
 * and therefore fails silently in Node, returning raw keys instead of values.
 */
async function initI18nForNode() {
  const translationsEn = JSON.parse(
    fs.readFileSync(
      path.resolve(import.meta.dirname, "../client/public/locales/en/translation.json"),
      "utf-8",
    ),
  );

  await i18n.init({
    lng: "en",
    fallbackLng: "en",
    resources: { en: { translation: translationsEn } },
    interpolation: { escapeValue: false },
  });
}

dotenv.config({ path: ".env" });
dotenv.config({ path: ".env.local", override: true });

function getSiteUrl(): string | null {
  const explicit = process.env.SITE_URL || process.env.VITE_SITE_URL || process.env.PUBLIC_SITE_URL;
  if (explicit && typeof explicit === "string" && explicit.trim()) return explicit.trim().replace(/\/+$/, "");
  const vercel = process.env.VERCEL_URL;
  if (vercel && typeof vercel === "string" && vercel.trim()) return `https://${vercel.trim().replace(/\/+$/, "")}`;
  return null;
}

function stripHtml(input: string): string {
  return String(input || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function replaceBetween(source: string, startMarker: string, endMarker: string, replacement: string): string {
  const startIdx = source.indexOf(startMarker);
  const endIdx = source.indexOf(endMarker);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    throw new Error(`Could not find markers: ${startMarker} ... ${endMarker}`);
  }
  const before = source.slice(0, startIdx + startMarker.length);
  const after = source.slice(endIdx);
  return `${before}\n${replacement}\n${after}`;
}

async function fetchLandingData(convexUrl: string) {
  const client = new ConvexHttpClient(convexUrl);

  const [modules, unitsEn, vocab, betaScope] = await Promise.all([
    client.query(api.modules.getAllModulesConsolidated, {}),
    client.query(api.units.getAllUnitsMetadata, { language: "en" }),
    // Prerender assumes a non-privileged, logged-out visitor - never bake
    // preview/offline content into the static landing page.
    client.query(api.vocabulary.getAllCourseVocabulary, { learnerView: true }),
    client.query(api.platform.getPublicBetaScope, {}),
  ]);

  const counts = computeLandingCounts({ modules: modules as any, unitsEn: unitsEn as any, vocab: vocab as any });
  const modulesData = buildLandingModuleCards({ modules: modules as any, unitsEn: unitsEn as any, vocab: vocab as any });
  // Same fallback as Home.tsx while the public beta scope query is unresolved.
  const betaPhaseActive = (betaScope as { betaPhaseActive?: boolean } | null)?.betaPhaseActive ?? true;

  return { counts, modulesData, betaPhaseActive };
}

async function main() {
  const convexUrl = process.env.VITE_CONVEX_URL || process.env.CONVEX_URL;
  if (!convexUrl) {
    throw new Error("Missing CONVEX URL (set VITE_CONVEX_URL or CONVEX_URL for prerender).");
  }

  const siteUrl = getSiteUrl();
  const isWaitlistMode = process.env.VITE_WAITLIST_MODE === "on";
  const showWaitlist = isWaitlistMode; // prerender assumes non-privileged, logged-out visitor
  const isBetaEnv = process.env.VITE_BETA_ENV === "on";

  await initI18nForNode();
  const t = (key: string, options?: Record<string, any>) => i18n.t(key, options) as string;

  const { counts, modulesData, betaPhaseActive } = await fetchLandingData(convexUrl);

  const heroDescriptionPlain = stripHtml(showWaitlist ? t("home.hero.descriptionWaitlist") : t("home.hero.description", counts));
  const guaranteePlain = stripHtml(t("home.guarantee.line"));
  const metaDescription = `${heroDescriptionPlain} ${guaranteePlain}`.trim();
  const title = t("app.title") || "Serbian AI Tutor";

  const headTags: string[] = [];
  headTags.push(`<title>${escapeHtml(title)}</title>`);
  headTags.push(`<meta name="description" content="${escapeHtml(metaDescription)}" />`);
  if (isBetaEnv) {
    // Closed beta on beta.learn-with.me must never be indexed as a duplicate of the live site.
    // The same index.html is served for every route (SPA rewrite in vercel.json), so this
    // single meta tag covers the whole app, not just the landing page.
    headTags.push(`<meta name="robots" content="noindex, nofollow" />`);
  }

  if (siteUrl) {
    headTags.push(`<link rel="canonical" href="${escapeHtml(siteUrl + "/")}" />`);
    headTags.push(`<meta property="og:url" content="${escapeHtml(siteUrl + "/")}" />`);
    headTags.push(`<meta property="og:image" content="${escapeHtml(siteUrl + "/og-image.png")}" />`);
    headTags.push(`<meta property="og:image:width" content="1200" />`);
    headTags.push(`<meta property="og:image:height" content="630" />`);
  }

  headTags.push(`<meta property="og:type" content="website" />`);
  headTags.push(`<meta property="og:title" content="${escapeHtml(title)}" />`);
  headTags.push(`<meta property="og:description" content="${escapeHtml(metaDescription)}" />`);
  headTags.push(`<meta name="twitter:card" content="summary_large_image" />`);
  headTags.push(`<meta name="twitter:title" content="${escapeHtml(title)}" />`);
  headTags.push(`<meta name="twitter:description" content="${escapeHtml(metaDescription)}" />`);
  if (siteUrl) {
    headTags.push(`<meta name="twitter:image" content="${escapeHtml(siteUrl + "/og-image.png")}" />`);
  }

  // --- Structured Data (JSON-LD) ---

  const websiteSchema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: title,
    ...(siteUrl ? { url: siteUrl + "/" } : {}),
  };
  headTags.push(`<script type="application/ld+json">${JSON.stringify(websiteSchema)}</script>`);

  const courseSchema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: title,
    description: metaDescription,
    provider: {
      "@type": "Organization",
      name: "JACKSENN.ME",
      ...(siteUrl ? { url: siteUrl + "/" } : {}),
    },
    inLanguage: "sr",
    teaches: "Serbian language essentials for expats and travelers",
    ...(siteUrl ? { url: siteUrl + "/" } : {}),
  };
  headTags.push(`<script type="application/ld+json">${JSON.stringify(courseSchema)}</script>`);

  const faqKeys = Array.from({ length: 10 }, (_, i) => i + 1);
  const faqEntries = faqKeys
    .map((n) => {
      const q = t(`home.faq.q${n}.question`);
      const a = stripHtml(
        showWaitlist
          ? (t(`home.faq.q${n}.answerWaitlist`, { defaultValue: "" }) || t(`home.faq.q${n}.answer`, counts))
          : t(`home.faq.q${n}.answer`, counts),
      );
      if (!q || !a || q.startsWith("home.faq.")) return null;
      return { "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } };
    })
    .filter(Boolean);

  if (faqEntries.length > 0) {
    const faqSchema: Record<string, unknown> = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqEntries,
    };
    headTags.push(`<script type="application/ld+json">${JSON.stringify(faqSchema)}</script>`);
  }

  const appHtml = renderToStaticMarkup(
    React.createElement(LandingSsg, {
      t,
      counts,
      modules: modulesData,
      showWaitlist,
      betaPhaseActive,
    })
  );

  const outPath = path.resolve(process.cwd(), "dist", "public", "index.html");
  if (!fs.existsSync(outPath)) {
    throw new Error(`Expected build output not found: ${outPath}. Did you run \`vite build\` first?`);
  }

  const raw = fs.readFileSync(outPath, "utf-8");
  const withHead = replaceBetween(raw, "<!--PRERENDER_HEAD_START-->", "<!--PRERENDER_HEAD_END-->", headTags.join("\n"));

  const rootBlock = `<div id="root" data-prerendered="1">${appHtml}</div>`;
  const finalHtml = replaceBetween(withHead, "<!--PRERENDER_ROOT_START-->", "<!--PRERENDER_ROOT_END-->", rootBlock);

  fs.writeFileSync(outPath, finalHtml, "utf-8");
  console.log(`[prerender-landing] Wrote prerendered HTML to ${outPath}`);
}

function escapeHtml(input: string): string {
  return String(input)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

main().catch((e) => {
  const isNetworkError =
    e?.cause?.code === "ENOTFOUND" ||
    e?.cause?.code === "ECONNREFUSED" ||
    e?.cause?.code === "ETIMEDOUT" ||
    (e instanceof TypeError && e.message === "fetch failed");

  if (isNetworkError) {
    console.warn(
      "[prerender-landing] Skipping prerender – could not reach Convex backend (network error). " +
      "The landing page will use client-side rendering instead.\n" +
      `  Cause: ${e?.cause?.code ?? e.message}`
    );
    process.exit(0);
  }

  console.error("[prerender-landing] Failed:", e);
  process.exit(1);
});

