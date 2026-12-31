import { describe, expect, it, vi } from "vitest";
import { MODEL_META } from "../client/src/components/admin/contentStudio/constants";
import {
  classifyChatModel,
  mergePricedChatModels,
} from "../convex/ai/chatModelCatalog";
import {
  FALLBACK_MODEL_PRICING,
  MODEL_PRICING,
  getModelPricing,
  usdPerEnergy,
} from "../convex/ai/modelPricing";
import { estimateCostUsdFromEnv } from "../convex/contentStudio/_shared";
import {
  DEFAULT_ENERGY_USD_PER_UNIT,
  measuredTokensToEnergy,
} from "../convex/energy";
import { isShutdownGeminiModel } from "../convex/contentStudio/_modelCapabilities";

/**
 * Every model offered in Chat Admin or Content Studio must have a verified
 * price. Energy and Content Studio cost then use that model's own rates
 * instead of the Gemini 3.5 Flash-Lite fallback.
 */

const CHEAP_MODELS = [
  {
    id: "gemini-2.5-flash-lite",
    inputUsdPer1M: 0.10,
    outputUsdPer1M: 0.40,
  },
  {
    id: "gemini-3.1-flash-lite",
    inputUsdPer1M: 0.25,
    outputUsdPer1M: 1.50,
  },
] as const;

const STUDIO_MODELS = Object.values(MODEL_META).flat();
const LISTED_MODEL_IDS = [
  ...new Set([
    ...STUDIO_MODELS.map((model) => model.id),
    ...Object.keys(MODEL_PRICING),
  ]),
];

const SELECTABLE_MODEL_IDS = LISTED_MODEL_IDS.filter(
  (id) => !isShutdownGeminiModel(id),
);

const USAGE = { inputTokens: 100_000, outputTokens: 20_000 };
const ENERGY_CONFIG = { usdPerEnergyUnit: DEFAULT_ENERGY_USD_PER_UNIT };

function expectedEnergy(modelId: string): number {
  const pricing = MODEL_PRICING[modelId];
  const usd = usdPerEnergy(pricing, {
    input: USAGE.inputTokens,
    output: USAGE.outputTokens,
  });
  return Math.max(1, Math.ceil(usd / DEFAULT_ENERGY_USD_PER_UNIT));
}

describe("selection lists include the cheap Gemini models", () => {
  it.each(CHEAP_MODELS)("$id is selectable in Content Studio with the official price", (cheap) => {
    const entry = MODEL_META.gemini.find((model) => model.id === cheap.id);
    expect(entry).toBeDefined();
    expect(entry?.shutdown).not.toBe(true);
    expect(entry?.inputPricePer1M).toBe(cheap.inputUsdPer1M);
    expect(entry?.outputPricePer1M).toBe(cheap.outputUsdPer1M);
  });

  it.each(CHEAP_MODELS)("$id is selectable in the chat catalog with the official price", (cheap) => {
    const entry = classifyChatModel("google", cheap.id);
    expect(entry.selectable).toBe(true);
    expect(entry.inputUsdPer1M).toBe(cheap.inputUsdPer1M);
    expect(entry.outputUsdPer1M).toBe(cheap.outputUsdPer1M);
  });

  it("keeps the cheap models in the chat list even when the provider list omits them", () => {
    const merged = mergePricedChatModels([]);
    for (const cheap of CHEAP_MODELS) {
      const entry = merged.find((model) => model.id === cheap.id);
      expect(entry?.selectable).toBe(true);
      expect(entry?.inputUsdPer1M).toBe(cheap.inputUsdPer1M);
      expect(entry?.outputUsdPer1M).toBe(cheap.outputUsdPer1M);
    }
  });
});

describe("every listed model has a price entry", () => {
  it.each(LISTED_MODEL_IDS)("%s has a MODEL_PRICING row", (modelId) => {
    const row = MODEL_PRICING[modelId];
    expect(row, `${modelId} is listed without a price`).toBeDefined();
    expect(row.inputUsdPer1M).toBeGreaterThan(0);
    expect(row.outputUsdPer1M).toBeGreaterThan(0);
  });

  it.each(STUDIO_MODELS)("Content Studio prices for $id match MODEL_PRICING", (model) => {
    const row = MODEL_PRICING[model.id];
    expect(row.inputUsdPer1M).toBe(model.inputPricePer1M);
    expect(row.outputUsdPer1M).toBe(model.outputPricePer1M);
  });

  it("prices gemini-3.8-flash at the 2027-01-01 rate and bills shut-down 2.5 Pro at that rate", () => {
    expect(MODEL_PRICING["gemini-3.8-flash"]).toMatchObject({
      inputUsdPer1M: 1.50,
      outputUsdPer1M: 7.50,
    });
    expect(MODEL_PRICING["gemini-2.5-pro"]).toMatchObject({
      inputUsdPer1M: 1.50,
      outputUsdPer1M: 7.50,
    });
    expect(getModelPricing("gemini-2.5-pro")).toMatchObject({
      inputUsdPer1M: 1.50,
      outputUsdPer1M: 7.50,
    });
    const studioPro = MODEL_META.gemini.find((model) => model.id === "gemini-2.5-pro");
    expect(studioPro?.shutdown).toBe(true);
    expect(studioPro?.inputPricePer1M).toBe(1.50);
    expect(studioPro?.outputPricePer1M).toBe(7.50);
  });

  it("falls back to the Gemini 3.5 Flash-Lite rate for an unknown model", () => {
    expect(FALLBACK_MODEL_PRICING).toMatchObject({
      inputUsdPer1M: 0.30,
      outputUsdPer1M: 2.50,
    });
    expect(getModelPricing("unknown-model-without-price")).toEqual(FALLBACK_MODEL_PRICING);
  });
});

describe("AI_PRICING_USD_PER_1M_JSON override", () => {
  it("lets Content Studio cost use the env table and leaves Energy on MODEL_PRICING", async () => {
    const previous = process.env.AI_PRICING_USD_PER_1M_JSON;
    process.env.AI_PRICING_USD_PER_1M_JSON = JSON.stringify({
      "gemini:gemini-3.5-flash-lite": { input: 9, output: 9 },
    });
    vi.resetModules();
    try {
      const { estimateCostUsdFromEnv } = await import("../convex/contentStudio/_shared");
      expect(
        estimateCostUsdFromEnv({
          provider: "gemini",
          model: "gemini-3.5-flash-lite",
          usage: { inputTokens: 1_000_000, outputTokens: 0 },
        }),
      ).toBe(9);
      expect(getModelPricing("gemini-3.5-flash-lite").inputUsdPer1M).toBe(0.30);
    } finally {
      if (previous === undefined) delete process.env.AI_PRICING_USD_PER_1M_JSON;
      else process.env.AI_PRICING_USD_PER_1M_JSON = previous;
      vi.resetModules();
    }
  });
});

describe("energy and cost use each selectable model's own price", () => {
  it.each(SELECTABLE_MODEL_IDS)("%s is billed at its listed rates", (modelId) => {
    const row = MODEL_PRICING[modelId];
    expect(getModelPricing(modelId)).toMatchObject({
      inputUsdPer1M: row.inputUsdPer1M,
      outputUsdPer1M: row.outputUsdPer1M,
      provider: row.provider,
    });

    expect(measuredTokensToEnergy(USAGE, modelId, ENERGY_CONFIG)).toBe(
      expectedEnergy(modelId),
    );

    const studioProvider = row.provider === "google" ? "gemini" : "openai";
    const expectedCost =
      Math.round(
        ((USAGE.inputTokens / 1_000_000) * row.inputUsdPer1M +
          (USAGE.outputTokens / 1_000_000) * row.outputUsdPer1M) *
          1e6,
      ) / 1e6;
    expect(
      estimateCostUsdFromEnv({
        provider: studioProvider,
        model: modelId,
        usage: USAGE,
      }),
    ).toBe(expectedCost);
  });

  it.each(CHEAP_MODELS)("$id is not charged at the Flash-Lite fallback rate", (cheap) => {
    const cheapEnergy = measuredTokensToEnergy(USAGE, cheap.id, ENERGY_CONFIG);
    const fallbackEnergy = Math.max(
      1,
      Math.ceil(
        usdPerEnergy(FALLBACK_MODEL_PRICING, {
          input: USAGE.inputTokens,
          output: USAGE.outputTokens,
        }) / DEFAULT_ENERGY_USD_PER_UNIT,
      ),
    );
    expect(cheapEnergy).toBe(expectedEnergy(cheap.id));
    expect(cheapEnergy).not.toBe(fallbackEnergy);
  });
});
