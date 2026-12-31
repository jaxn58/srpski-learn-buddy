/**
 * AI Energy – Single Source of Truth for cost calculation, charging and resets.
 *
 * Billing model (Phase 1 – measured usage):
 *  - **Preview**: heuristic token band → approximate Energy range (`~min–max`).
 *  - **Actual charge**: measured LLM input/output tokens → Energy via USD formula.
 *  - **Overdraft**: one action may exceed available balance; deficit becomes
 *    `energyDebtBalance`. Subsequent charges automatically clear the debt from
 *    the effective balance, so the user is only blocked when nothing spendable
 *    is left (`available <= 0`). The monthly reset also settles any carried
 *    debt against the new quota (see `processMonthlyEnergyResets`).
 *
 * Charging order: monthly inclusive quota first, then non-expiring top-up
 * balance (see 02_TOKEN_SYSTEM.md §5).
 */
import type { QueryCtx, MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import {
  getModelPricing,
  usdPerEnergy,
} from "./ai/modelPricing";
import { loadBetaPhaseActive, loadBetaEnergyQuota } from "./platform";
import { resolveGeminiModelId } from "./contentStudio/_modelCapabilities";

// ============= Launch defaults (mirror 02_TOKEN_SYSTEM.md) =============

export const DEFAULT_ENERGY_COSTS = {
  compact: 1,
  detailed: 3,
  ragSurcharge: 1,
  visionSurcharge: 3,
  uploadBase: 5,
  /** Linear factor: Energy added per KB of attachment payload. */
  uploadPerKb: 0.02, // → 1 Energy per 50 KB
} as const;

/** Default USD target per 1 Energy (worst-case mix from 03_PREISKALKULATION.md). */
export const DEFAULT_ENERGY_USD_PER_UNIT = 0.00166;

export const DEFAULT_TIER_QUOTAS = {
  full: 750,
  buddy: 600,
  basic: 250,
  course: 0,
} as const;

/** Beta testers: course_ai taste pack – enough for meaningful testing at low cost. */
export const DEFAULT_BETA_ENERGY_QUOTA = 120;

/** Hard technical input cap for uploads (independent of energy balance). */
export const DEFAULT_UPLOAD_MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

// ============= Resolved energy config =============

export type EnergyConfig = {
  costs: {
    compact: number;
    detailed: number;
    ragSurcharge: number;
    visionSurcharge: number;
    uploadBase: number;
    uploadPerKb: number;
  };
  quotas: {
    full: number;
    buddy: number;
    basic: number;
  };
  uploadMaxFileBytes: number;
  /** USD cost target for converting measured LLM spend → 1 Energy unit. */
  usdPerEnergyUnit: number;
};

export async function loadEnergyConfig(ctx: QueryCtx | MutationCtx): Promise<EnergyConfig> {
  // @ts-ignore TS2589 – Convex schema depth limit (large schema)
  const cfg = await ctx.db.query("platformConfig").first();
  return {
    costs: {
      compact: cfg?.energyCostCompact ?? DEFAULT_ENERGY_COSTS.compact,
      detailed: cfg?.energyCostDetailed ?? DEFAULT_ENERGY_COSTS.detailed,
      ragSurcharge: cfg?.energyRagSurcharge ?? DEFAULT_ENERGY_COSTS.ragSurcharge,
      visionSurcharge: cfg?.energyVisionSurcharge ?? DEFAULT_ENERGY_COSTS.visionSurcharge,
      uploadBase: cfg?.energyUploadBase ?? DEFAULT_ENERGY_COSTS.uploadBase,
      uploadPerKb: cfg?.energyUploadPerKb ?? DEFAULT_ENERGY_COSTS.uploadPerKb,
    },
    quotas: {
      full: cfg?.energyQuotaFull ?? DEFAULT_TIER_QUOTAS.full,
      buddy: cfg?.energyQuotaBuddy ?? DEFAULT_TIER_QUOTAS.buddy,
      basic: cfg?.energyQuotaBasic ?? DEFAULT_TIER_QUOTAS.basic,
    },
    uploadMaxFileBytes: cfg?.uploadMaxFileBytes ?? DEFAULT_UPLOAD_MAX_FILE_BYTES,
    usdPerEnergyUnit: cfg?.energyUsdPerUnit ?? DEFAULT_ENERGY_USD_PER_UNIT,
  };
}

// ============= Token usage → Energy =============

export type TokenUsage = {
  inputTokens: number;
  outputTokens: number;
};

/** Convert measured LLM tokens to Energy units (minimum 1). */
export function measuredTokensToEnergy(
  usage: TokenUsage,
  modelName: string,
  config: Pick<EnergyConfig, "usdPerEnergyUnit">
): number {
  const pricing = getModelPricing(modelName);
  const usd = usdPerEnergy(pricing, {
    input: Math.max(0, usage.inputTokens),
    output: Math.max(0, usage.outputTokens),
  });
  return Math.max(1, Math.ceil(usd / config.usdPerEnergyUnit));
}

/** Heuristic char→token estimate when the provider omits usage metadata. */
export function estimateTokensFromText(inputChars: number, outputChars: number): TokenUsage {
  return {
    inputTokens: Math.max(1, Math.ceil(inputChars / 4)),
    outputTokens: Math.max(1, Math.ceil(outputChars / 4)),
  };
}

/** Preview band for UI – not used for billing. */
export type EnergyPreviewBand = {
  costMin: number;
  costMax: number;
  /** Midpoint for legacy single-value displays. */
  costMid: number;
};

/**
 * Gemini 2.5 image and PDF page estimate.
 * Source: https://ai.google.dev/gemini-api/docs/document-processing
 * (Gemini 2.5: flat 258 tokens per page) and the older 258-token image rule.
 */
export const GEMINI_25_IMAGE_INPUT_TOKENS = 258;
export const GEMINI_25_TOKENS_PER_PDF_PAGE = 258;

/**
 * Gemini 3 default media tokens. The chat does not set media_resolution.
 * Source: https://ai.google.dev/gemini-api/docs/media-resolution
 * Gemini 4 and Gemini 3, unspecified default: Image 1120, PDF 560.
 */
export const GEMINI_3_IMAGE_INPUT_TOKENS = 1120;
export const GEMINI_3_TOKENS_PER_PDF_PAGE = 560;

/** Image and PDF-page token estimate for the model that will answer. */
export function attachmentMediaTokens(modelName: string): {
  imageInputTokens: number;
  tokensPerPdfPage: number;
} {
  const resolved = resolveGeminiModelId(modelName).toLowerCase();
  if (resolved.startsWith("gemini-2.5")) {
    return {
      imageInputTokens: GEMINI_25_IMAGE_INPUT_TOKENS,
      tokensPerPdfPage: GEMINI_25_TOKENS_PER_PDF_PAGE,
    };
  }
  return {
    imageInputTokens: GEMINI_3_IMAGE_INPUT_TOKENS,
    tokensPerPdfPage: GEMINI_3_TOKENS_PER_PDF_PAGE,
  };
}

/** Character cap applied before a text attachment is inlined into the prompt. */
export const ATTACHMENT_PREVIEW_TEXT_CHAR_CAP = 8_000;

/** Input tokens the preview adds for an attachment. Zero when the file shape is unknown. */
export function attachmentPreviewInputTokens(
  input: EnergyEstimateInput,
  modelName: string,
): number {
  const media = attachmentMediaTokens(modelName);
  if (input.hasImageAttachment) return media.imageInputTokens;
  const textChars = input.attachmentTextChars ?? 0;
  if (Number.isFinite(textChars) && textChars > 0) {
    const capped = Math.min(textChars, ATTACHMENT_PREVIEW_TEXT_CHAR_CAP);
    return Math.ceil(capped / 4);
  }
  const pages = Math.floor(input.attachmentPageCount ?? 0);
  if (Number.isFinite(pages) && pages > 0) {
    return pages * media.tokensPerPdfPage;
  }
  return 0;
}

export function previewEnergyBandForChat(
  config: EnergyConfig,
  input: EnergyEstimateInput,
  modelName: string
): EnergyPreviewBand {
  const isDetailed = input.responseMode === "detailed";
  const withRag = input.ragUsed === true;

  // Token heuristics derived from measured production data (June 2026).
  // Compact answers stay short; detailed answers with RAG consistently
  // produce 1000-3000 output tokens with 3000-8000 input tokens.
  const attachmentTokens = attachmentPreviewInputTokens(input, modelName);
  const inputMin = (isDetailed
    ? (withRag ? 3000 : 800)
    : (withRag ? 600 : 400)) + attachmentTokens;
  const inputMax = (isDetailed
    ? (withRag ? 6000 : 2000)
    : (withRag ? 3500 : 1200)) + attachmentTokens;
  const outputMin = isDetailed ? (withRag ? 1100 : 800) : 120;
  const outputMax = isDetailed ? 3000 : 450;

  const minEnergy = measuredTokensToEnergy(
    { inputTokens: inputMin, outputTokens: outputMin },
    modelName,
    config
  );
  const maxEnergy = measuredTokensToEnergy(
    { inputTokens: inputMax, outputTokens: outputMax },
    modelName,
    config
  );

  // Attachment tokens are folded into the answer band. The vision and upload
  // surcharges are not added here. `resolveChatEnergyCharge` still bills
  // measured tokens, and uses the flat upload estimate only when a non-image
  // file returns no token usage.
  return {
    costMin: minEnergy,
    costMax: maxEnergy,
    costMid: Math.ceil((minEnergy + maxEnergy) / 2),
  };
}

// ============= Cost calculation (uploads + legacy flat preview helpers) =============

export type ActionType =
  | "compact"
  | "detailed"
  | "photo_scan"
  | "document_analysis";

export type EnergyEstimateInput = {
  responseMode?: "compact" | "detailed";
  ragUsed?: boolean;
  hasImageAttachment?: boolean;
  hasFileAttachment?: boolean;
  attachmentBytes?: number;
  /** PDF pages for the preview. Ignored by the charge. */
  attachmentPageCount?: number;
  /** Original text-file length for the preview. Ignored by the charge. */
  attachmentTextChars?: number;
};

export type EnergyEstimate = {
  /** Total energy this action will cost (rounded up to integer). */
  cost: number;
  /** Action type for the ledger entry. */
  actionType: ActionType;
  /** Whether RAG/context surcharge was applied. */
  ragUsed: boolean;
  /** Breakdown for UI preview – not persisted. */
  breakdown: {
    base: number;
    ragSurcharge: number;
    visionSurcharge: number;
    uploadSurcharge: number;
  };
};

/**
 * Resolve the canonical action type for a request. Image attachments take
 * precedence over file attachments (vision), then non-image files
 * (document_analysis), otherwise the response-mode.
 */
function resolveActionType(input: EnergyEstimateInput): ActionType {
  if (input.hasImageAttachment) return "photo_scan";
  if (input.hasFileAttachment) return "document_analysis";
  return input.responseMode === "detailed" ? "detailed" : "compact";
}

/** Flat-rate estimate – used for upload pricing preview only (not chat billing). */
export function estimateEnergyCost(config: EnergyConfig, input: EnergyEstimateInput): EnergyEstimate {
  const isDetailed = input.responseMode === "detailed";
  const base = isDetailed ? config.costs.detailed : config.costs.compact;
  const ragUsed = input.ragUsed === true;
  const ragSurcharge = ragUsed ? config.costs.ragSurcharge : 0;
  const visionSurcharge = input.hasImageAttachment ? config.costs.visionSurcharge : 0;

  let uploadSurcharge = 0;
  if (input.hasFileAttachment && !input.hasImageAttachment) {
    const kb = (input.attachmentBytes ?? 0) / 1024;
    uploadSurcharge = config.costs.uploadBase + kb * config.costs.uploadPerKb;
  }

  const raw = base + ragSurcharge + visionSurcharge + uploadSurcharge;
  const cost = Math.max(1, Math.ceil(raw));
  return {
    cost,
    actionType: resolveActionType(input),
    ragUsed,
    breakdown: {
      base,
      ragSurcharge,
      visionSurcharge,
      uploadSurcharge: Math.ceil(uploadSurcharge),
    },
  };
}

/**
 * Energy actually charged for one chat reply.
 *
 * Measured tokens are the charge. When usage is missing, an image or a PDF
 * with a page count is billed from the model-specific media token estimate.
 * A non-image file without usage and without a page count still uses the
 * flat upload estimate.
 */
export function resolveChatEnergyCharge(
  config: EnergyConfig,
  input: EnergyEstimateInput,
  usage: TokenUsage,
  hasMeasuredUsage: boolean,
  modelName: string,
): number {
  if (!hasMeasuredUsage) {
    const pages = Math.floor(input.attachmentPageCount ?? 0);
    const canEstimatePdfPages =
      input.hasFileAttachment === true &&
      input.hasImageAttachment !== true &&
      Number.isFinite(pages) &&
      pages > 0;
    if (input.hasImageAttachment || canEstimatePdfPages) {
      const estimated = {
        inputTokens: usage.inputTokens + attachmentPreviewInputTokens(input, modelName),
        outputTokens: usage.outputTokens,
      };
      return measuredTokensToEnergy(estimated, modelName, config);
    }
    if (input.hasFileAttachment && !input.hasImageAttachment) {
      return estimateEnergyCost(config, input).cost;
    }
  }
  return measuredTokensToEnergy(usage, modelName, config);
}

// ============= Balance helpers =============

export type EnergyBalance = {
  unlimited: boolean;
  quotaMonthly: number;
  usedThisPeriod: number;
  topUpBalance: number;
  debtBalance: number;
  /** Effective spendable energy before a possible single overdraft. */
  available: number;
};

export function deriveEnergyBalance(
  sub: Doc<"userSubscriptions"> | null,
  fallbackQuota: number,
  unlimited: boolean
): EnergyBalance {
  if (unlimited) {
    return {
      unlimited: true,
      quotaMonthly: 0,
      usedThisPeriod: 0,
      topUpBalance: 0,
      debtBalance: 0,
      available: Number.POSITIVE_INFINITY,
    };
  }
  const quotaMonthly = sub?.energyQuotaMonthly ?? fallbackQuota;
  const usedThisPeriod = sub?.energyUsedThisPeriod ?? 0;
  const topUpBalance = sub?.energyTopUpBalance ?? 0;
  const debtBalance = sub?.energyDebtBalance ?? 0;
  const quotaRemaining = Math.max(0, quotaMonthly - usedThisPeriod);
  const available = Math.max(0, quotaRemaining + topUpBalance - debtBalance);
  return { unlimited: false, quotaMonthly, usedThisPeriod, topUpBalance, debtBalance, available };
}

// ============= Charging =============

export type ChargeResult =
  | {
      ok: true;
      charged: number;
      fromQuota: number;
      fromTopUp: number;
      debtCreated: number;
      /** Debt from a prior overdraft that was settled by this charge. */
      debtCleared: number;
    }
  | { ok: false; reason: "insufficient" | "debt"; available: number; required: number; debtBalance?: number };

/**
 * Atomically charge `amount` energy from measured usage.
 *
 * Behaviour:
 *  - If `available >= amount`, the charge succeeds. Any outstanding debt is
 *    settled from the same quota/top-up buckets in the same operation so the
 *    balance stays consistent with `deriveEnergyBalance` (which subtracts debt
 *    from `available`).
 *  - If `available < amount`, a single overdraft is allowed only when there is
 *    no prior debt (`energyDebtBalance === 0`); the deficit becomes new debt.
 *    Otherwise the charge is refused with `reason: "debt"`.
 */
export async function chargeEnergy(
  ctx: MutationCtx,
  userId: Id<"users">,
  amount: number,
  meta: {
    actionType: ActionType;
    ragUsed?: boolean;
    messageId?: Id<"chatMessages">;
    inputTokens?: number;
    outputTokens?: number;
    estimatedEnergyCost?: number;
    actualEnergyCost?: number;
  }
): Promise<ChargeResult> {
  if (amount <= 0) {
    return { ok: true, charged: 0, fromQuota: 0, fromTopUp: 0, debtCreated: 0, debtCleared: 0 };
  }

  // @ts-ignore TS2589 – Convex schema depth limit (large schema)
  let sub = await ctx.db
    .query("userSubscriptions")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .filter((q) => q.eq(q.field("status"), "active"))
    .first();

  if (!sub) {
    // Beta users may have energy access (via isBetaTester flag) without a
    // subscription row. Lazy-create a beta subscription so energy tracking
    // works correctly. Without this, chargeEnergy would silently charge 0.
    // @ts-ignore TS2589 – Convex schema depth limit (large schema)
    const user = await ctx.db.get(userId);
    const betaPhaseActive = await loadBetaPhaseActive(ctx);
    if (user && betaPhaseActive && user.isBetaTester === true) {
      const quota = await loadBetaEnergyQuota(ctx);
      const now = Date.now();
      const subId = await ctx.db.insert("userSubscriptions", {
        userId,
        planType: "beta",
        planDurationMonths: 12,
        planPrice: 0,
        expiresAt: now + 365 * 24 * 60 * 60 * 1000,
        status: "active",
        autoRenew: false,
        energyQuotaMonthly: quota,
        energyUsedThisPeriod: 0,
        energyTopUpBalance: 0,
        energyDebtBalance: 0,
        energyPeriodResetAt: nextMonthlyResetAt(now),
      });
      sub = await ctx.db.get(subId);
    }
  }

  if (!sub) {
    await ctx.db.insert("energyLedger", {
      userId,
      delta: 0,
      reason: "usage",
      actionType: meta.actionType,
      ragUsed: meta.ragUsed,
      messageId: meta.messageId,
      estInputTokens: meta.inputTokens,
      estOutputTokens: meta.outputTokens,
      estimatedEnergyCost: meta.estimatedEnergyCost,
      actualEnergyCost: meta.actualEnergyCost,
      createdAt: Date.now(),
    });
    return { ok: true, charged: 0, fromQuota: 0, fromTopUp: 0, debtCreated: 0, debtCleared: 0 };
  }

  const quotaMonthly = sub.energyQuotaMonthly ?? 0;
  const usedThisPeriod = sub.energyUsedThisPeriod ?? 0;
  const topUpBalance = sub.energyTopUpBalance ?? 0;
  const debtBalance = sub.energyDebtBalance ?? 0;
  const quotaRemaining = Math.max(0, quotaMonthly - usedThisPeriod);
  // `effectiveAvailable` mirrors `deriveEnergyBalance.available`: outstanding
  // debt is deducted so the spendable balance is honest. When there is enough
  // to cover both the current action and the carried debt, we settle the debt
  // as part of this charge (no separate top-up required).
  const effectiveAvailable = Math.max(0, quotaRemaining + topUpBalance - debtBalance);

  let fromQuota = 0;
  let fromTopUp = 0;
  let debtCreated = 0;
  let debtCleared = 0;

  if (effectiveAvailable >= amount) {
    // Charge covers the action; sweep any remaining debt out of the same
    // buckets so the ledger stays coherent.
    const totalDraw = amount + debtBalance;
    fromQuota = Math.min(quotaRemaining, totalDraw);
    fromTopUp = totalDraw - fromQuota;
    debtCleared = debtBalance;
    await ctx.db.patch(sub._id, {
      energyUsedThisPeriod: usedThisPeriod + fromQuota,
      energyTopUpBalance: topUpBalance - fromTopUp,
      energyDebtBalance: 0,
    });
  } else if (debtBalance > 0) {
    // No headroom left and the user still carries debt from a previous
    // overdraft: block until the debt is cleared via top-up or reset.
    return {
      ok: false,
      reason: "debt",
      available: effectiveAvailable,
      required: amount,
      debtBalance,
    };
  } else {
    // Single overdraft: consume all available balance, remainder becomes debt.
    fromQuota = quotaRemaining;
    fromTopUp = topUpBalance;
    debtCreated = amount - (quotaRemaining + topUpBalance);
    await ctx.db.patch(sub._id, {
      energyUsedThisPeriod: usedThisPeriod + fromQuota,
      energyTopUpBalance: topUpBalance - fromTopUp,
      energyDebtBalance: debtCreated,
    });
  }

  await ctx.db.insert("energyLedger", {
    userId,
    delta: -amount,
    reason: "usage",
    actionType: meta.actionType,
    ragUsed: meta.ragUsed,
    messageId: meta.messageId,
    estInputTokens: meta.inputTokens,
    estOutputTokens: meta.outputTokens,
    estimatedEnergyCost: meta.estimatedEnergyCost,
    actualEnergyCost: meta.actualEnergyCost ?? amount,
    createdAt: Date.now(),
  });

  return { ok: true, charged: amount, fromQuota, fromTopUp, debtCreated, debtCleared };
}

/** Apply a top-up: clear debt first, remainder goes to topUpBalance. */
export function applyTopUpToSubscriptionBalances(
  sub: Pick<Doc<"userSubscriptions">, "energyTopUpBalance" | "energyDebtBalance">,
  energyAdded: number
): { energyTopUpBalance: number; energyDebtBalance: number } {
  const debt = sub.energyDebtBalance ?? 0;
  const cleared = Math.min(debt, energyAdded);
  return {
    energyDebtBalance: debt - cleared,
    energyTopUpBalance: (sub.energyTopUpBalance ?? 0) + (energyAdded - cleared),
  };
}

// ============= Monthly reset =============

/** Compute the next reset timestamp: first day of next month, 00:00 UTC. */
export function nextMonthlyResetAt(nowMs: number): number {
  const d = new Date(nowMs);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
}

/** True if the subscription's period has ended and a reset is due. */
export function isResetDue(sub: Doc<"userSubscriptions">, nowMs: number): boolean {
  const resetAt = sub.energyPeriodResetAt;
  if (resetAt === undefined) return true;
  return nowMs >= resetAt;
}
