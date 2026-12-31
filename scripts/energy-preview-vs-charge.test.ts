import { describe, expect, it } from "vitest";
import {
  DEFAULT_ENERGY_COSTS,
  DEFAULT_ENERGY_USD_PER_UNIT,
  DEFAULT_TIER_QUOTAS,
  DEFAULT_UPLOAD_MAX_FILE_BYTES,
  GEMINI_25_IMAGE_INPUT_TOKENS,
  GEMINI_25_TOKENS_PER_PDF_PAGE,
  GEMINI_3_IMAGE_INPUT_TOKENS,
  GEMINI_3_TOKENS_PER_PDF_PAGE,
  attachmentMediaTokens,
  estimateEnergyCost,
  previewEnergyBandForChat,
  resolveChatEnergyCharge,
  type EnergyConfig,
  type EnergyEstimateInput,
} from "../convex/energy";

/**
 * Gemini 3 preview and missing-usage charge use 1120 tokens per image and
 * 560 tokens per PDF page. Source:
 * https://ai.google.dev/gemini-api/docs/media-resolution
 * The 2026-10-23 Dev measurement was taken on gemini-2.5-flash at 258
 * tokens per PDF page. Those measured token pairs stay the historical charge.
 */
const MODEL = "gemini-3.5-flash-lite";

const config: EnergyConfig = {
  costs: { ...DEFAULT_ENERGY_COSTS },
  quotas: {
    full: DEFAULT_TIER_QUOTAS.full,
    buddy: DEFAULT_TIER_QUOTAS.buddy,
    basic: DEFAULT_TIER_QUOTAS.basic,
  },
  uploadMaxFileBytes: DEFAULT_UPLOAD_MAX_FILE_BYTES,
  usdPerEnergyUnit: DEFAULT_ENERGY_USD_PER_UNIT,
};

describe("Gemini 3 attachment token estimates", () => {
  it("uses 1120 image tokens and 560 PDF tokens for Gemini 3, and 258 for Gemini 2.5", () => {
    expect(GEMINI_3_IMAGE_INPUT_TOKENS).toBe(1120);
    expect(GEMINI_3_TOKENS_PER_PDF_PAGE).toBe(560);
    expect(attachmentMediaTokens("gemini-3.5-flash-lite")).toEqual({
      imageInputTokens: 1120,
      tokensPerPdfPage: 560,
    });
    expect(attachmentMediaTokens("gemini-3.8-flash")).toEqual({
      imageInputTokens: 1120,
      tokensPerPdfPage: 560,
    });
    expect(attachmentMediaTokens("gemini-2.5-flash")).toEqual({
      imageInputTokens: 1120,
      tokensPerPdfPage: 560,
    });
    expect(attachmentMediaTokens("gemini-2.5-flash-lite")).toEqual({
      imageInputTokens: GEMINI_25_IMAGE_INPUT_TOKENS,
      tokensPerPdfPage: GEMINI_25_TOKENS_PER_PDF_PAGE,
    });
  });

  it("shows about 41-42 Energy for a 400-page PDF on gemini-3.5-flash-lite", () => {
    const preview = previewEnergyBandForChat(
      config,
      {
        responseMode: "compact",
        ragUsed: true,
        hasFileAttachment: true,
        attachmentBytes: 1220928,
        attachmentPageCount: 400,
      },
      MODEL,
    );
    expect(preview.costMin).toBe(41);
    expect(preview.costMax).toBe(42);
    expect(preview.costMid).toBe(42);
  });

  it("charges the Gemini 3 page estimate when a PDF reports no usage", () => {
    const input: EnergyEstimateInput = {
      responseMode: "compact",
      ragUsed: true,
      hasFileAttachment: true,
      attachmentBytes: 1220928,
      attachmentPageCount: 400,
    };
    const charge = resolveChatEnergyCharge(
      config,
      input,
      { inputTokens: 956, outputTokens: 20 },
      false,
      MODEL,
    );
    expect(charge).toBe(41);
    expect(charge).not.toBe(estimateEnergyCost(config, input).cost);
  });

  it("keeps the flat upload estimate when a PDF has no usage and no page count", () => {
    const input: EnergyEstimateInput = {
      responseMode: "compact",
      ragUsed: true,
      hasFileAttachment: true,
      attachmentBytes: 1220928,
    };
    const flat = estimateEnergyCost(config, input);
    const charge = resolveChatEnergyCharge(
      config,
      input,
      { inputTokens: 0, outputTokens: 0 },
      false,
      MODEL,
    );
    expect(charge).toBe(flat.cost);
    expect(charge).toBe(31);
  });

  it("bills measured tokens when the provider reports usage", () => {
    const charge = resolveChatEnergyCharge(
      config,
      {
        responseMode: "compact",
        ragUsed: true,
        hasFileAttachment: true,
        attachmentBytes: 1220928,
        attachmentPageCount: 400,
      },
      { inputTokens: 3824 + 400 * 560, outputTokens: 55 },
      true,
      MODEL,
    );
    expect(charge).toBe(42);
  });
});

describe("historical 2026-10-23 measurement", () => {
  it("still charges the measured 2.5 token pairs", () => {
    const imageCharge = resolveChatEnergyCharge(
      config,
      { responseMode: "compact", ragUsed: true, hasImageAttachment: true },
      { inputTokens: 4004, outputTokens: 39 },
      true,
      MODEL,
    );
    const pdfCharge = resolveChatEnergyCharge(
      config,
      { responseMode: "compact", ragUsed: true, hasFileAttachment: true },
      { inputTokens: 106962, outputTokens: 55 },
      true,
      MODEL,
    );
    const plainCharge = resolveChatEnergyCharge(
      config,
      { responseMode: "compact", ragUsed: true },
      { inputTokens: 3824, outputTokens: 45 },
      true,
      MODEL,
    );
    expect(imageCharge).toBe(1);
    expect(pdfCharge).toBe(20);
    expect(plainCharge).toBe(1);
  });
});
