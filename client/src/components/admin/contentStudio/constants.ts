import type { DraftStatusKey, ModelEntry, ModelTier, Provider, SectionOption, StageKey } from "./types";

// Gemini entries verified 2026-12-31 against
// https://ai.google.dev/gemini-api/docs/models and
// https://ai.google.dev/gemini-api/docs/pricing (Standard tier, USD per 1M tokens).
// Removed: gemini-3.1-flash-lite-preview (shut down 2026-05-25),
//          gemini-3-flash-preview (legacy; Google recommends gemini-3.6-flash or newer).
// gemini-2.5-flash and gemini-2.5-pro shut down on 2026-12-01 and stay listed
// only as disabled entries. gemini-2.5-flash-lite remains available.
// From 2027-01-01, gemini-3.6/3.8-flash cost 1.50 / 7.50. Update this table and
// convex/ai/modelPricing.ts together.
export const MODEL_META: Record<Provider, ModelEntry[]> = {
  gemini: [
    {
      id: "gemini-3.1-pro-preview",
      title: "gemini-3.1-pro-preview",
      blurb: "Top pick for Creator – generates grammatically precise, culturally authentic Serbian learning units with nuanced dialogue and exercises. Best overall language quality. Preview (Feb 2026), thinking always on",
      tier: "flagship",
      inputPricePer1M: 2.00,
      outputPricePer1M: 12.0,
    },
    {
      id: "gemini-3.8-flash",
      title: "gemini-3.8-flash",
      blurb: "Default Creator (stable) – Google's most capable Flash model (Sep 2026). Standard price from 2027-01-01: 1.50 / 7.50. Thinking always on. GA",
      tier: "premium",
      inputPricePer1M: 1.50,
      outputPricePer1M: 7.50,
    },
    {
      id: "gemini-2.5-pro",
      title: "gemini-2.5-pro (shut down)",
      blurb: "Shut down on 2026-12-01. Google redirects this id to gemini-3.8-flash. The listed price is the replacement rate from 2027-01-01: 1.50 / 7.50. Select gemini-3.8-flash instead.",
      tier: "premium",
      inputPricePer1M: 1.50,
      outputPricePer1M: 7.50,
      shutdown: true,
    },
    {
      id: "gemini-2.5-flash",
      title: "gemini-2.5-flash (shut down)",
      blurb: "Shut down on 2026-12-01. Google redirects this id to gemini-3.5-flash-lite. Select gemini-3.5-flash-lite instead.",
      tier: "balanced",
      inputPricePer1M: 0.30,
      outputPricePer1M: 2.50,
      shutdown: true,
    },
    {
      id: "gemini-3.5-flash-lite",
      title: "gemini-3.5-flash-lite",
      blurb: "Default Lector (Gemini 3 generation, stable) – replacement for gemini-2.5-flash at the same 0.30 / 2.50 price; suitable for audits and consistency checks. GA (Jul 2026)",
      tier: "balanced",
      inputPricePer1M: 0.30,
      outputPricePer1M: 2.50,
    },
    {
      id: "gemini-3.1-flash-lite",
      title: "gemini-3.1-flash-lite",
      blurb: "Budget Lector (stable) – sufficient for lightweight audits and metadata checks. GA (May 2026), shutdown announced for 2027-05-07 (replacement: gemini-3.5-flash-lite)",
      tier: "budget",
      inputPricePer1M: 0.25,
      outputPricePer1M: 1.50,
    },
    {
      id: "gemini-2.5-flash-lite",
      title: "gemini-2.5-flash-lite",
      blurb: "Minimal Lector only – suitable for basic metadata checks and high-volume passes. Too limited for nuanced language content creation or deep audit. GA",
      tier: "ultra-budget",
      inputPricePer1M: 0.10,
      outputPricePer1M: 0.40,
    },
  ],
  openai: [
    {
      id: "gpt-4.1",
      title: "gpt-4.1",
      blurb: "Latest GPT flagship; 1M context, strong reasoning",
      tier: "premium",
      inputPricePer1M: 2.0,
      outputPricePer1M: 8.0,
    },
    {
      id: "gpt-4o",
      title: "gpt-4o",
      blurb: "Reliable all-rounder; multimodal, great for authoring",
      tier: "balanced",
      inputPricePer1M: 2.50,
      outputPricePer1M: 10.0,
    },
    {
      id: "gpt-4o-mini",
      title: "gpt-4o-mini",
      blurb: "Compact & fast; suitable for audit and simple fixes",
      tier: "budget",
      inputPricePer1M: 0.15,
      outputPricePer1M: 0.60,
    },
    {
      id: "gpt-4.1-nano",
      title: "gpt-4.1-nano",
      blurb: "Ultra-lightweight; lowest cost for high-volume tasks",
      tier: "ultra-budget",
      inputPricePer1M: 0.10,
      outputPricePer1M: 0.40,
    },
  ],
};

export const TIER_BADGE_CONFIG: Record<ModelTier, { label: string; className: string }> = {
  "ultra-budget": { label: "Ultra-Budget", className: "bg-[color:var(--green-soft)] text-[color:var(--ink)] dark:bg-[color:var(--green-soft)] dark:text-[color:var(--green)]" },
  "budget":       { label: "Budget",       className: "bg-[color:var(--blue-soft)] text-[color:var(--ink)] dark:bg-[color:var(--blue-soft)] dark:text-[color:var(--blue)]" },
  "balanced":     { label: "Balanced",     className: "bg-[color:var(--gold-soft)] text-[color:var(--ink)] dark:bg-[color:var(--gold-soft)] dark:text-[color:var(--gold-deep)]" },
  "premium":      { label: "Premium",      className: "bg-[color:var(--gold-soft)] text-[color:var(--ink)] dark:bg-[color:var(--gold-soft)] dark:text-[color:var(--gold-deep)]" },
  "flagship":     { label: "Flagship",     className: "bg-[color:var(--purple-soft)] text-[color:var(--ink)] dark:bg-[color:var(--purple-soft)] dark:text-[color:var(--purple)]" },
};

export const STAGE_HELP: Record<StageKey, string> = {
  specialist:
    "Creator: generates the full unit as Markdown (Manus-compatible) which is then parsed into unitPackage.v1.",
  auditor:
    "Lector: reviews consistency/risk/obvious issues and can block publishing (structured findings).",
  translator:
    "EN → DE Translator: admin skills injected into metadata, section, and interactive-test translation prompts.",
};

export const CONTENT_STUDIO_DIALOG_WIDTH = "w-[98vw] max-w-[98vw] sm:w-[90vw] sm:max-w-[90vw] md:w-[80vw] md:max-w-[80vw]";

// English fallback labels for unit statuses. Translated at render time via
// `t(\`admin.contentStudio.status.${key}\`, DRAFT_STATUS_LABEL[key])` (see StatusBadge.tsx).
export const DRAFT_STATUS_LABEL: Record<DraftStatusKey, string> = {
  draft: "In progress",
  qc_failed: "Validator failed",
  qc_passed: "Validated",
  audit_failed: "Lector flagged issues",
  ready_to_publish: "Ready to publish",
  published: "Published",
};

export const TIER_ORDER: ModelTier[] = ["flagship", "premium", "balanced", "budget", "ultra-budget"];

export const SECTION_OPTIONS: SectionOption[] = [
  { value: "overview", label: "Overview" },
  { value: "vocabulary", label: "Vocabulary" },
  { value: "grammar", label: "Grammar" },
  { value: "phrases", label: "Phrases & Dialogues" },
  { value: "exercises", label: "Interactive Test (Exercises)" },
  { value: "cultural", label: "Cultural Note" },
];

export function stageOrderedModels(provider: Provider, stage: StageKey): ModelEntry[] {
  const base = MODEL_META[provider] || [];
  if (stage === "specialist") {
    return [...base].sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier));
  }
  return [...base].sort((a, b) => TIER_ORDER.indexOf(b.tier) - TIER_ORDER.indexOf(a.tier));
}

export function isKnownModel(provider: Provider, model: string): boolean {
  return (MODEL_META[provider] || []).some((m) => m.id === model);
}
