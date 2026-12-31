import { describe, expect, it } from "vitest";
import {
  aiSdkGoogleProviderOptions,
  buildChatGenerationFields,
  openAiCompatGeminiExtras,
} from "../convex/ai/chatConfig";
import {
  buildAiSdkThinkingConfig,
  buildChatThinkingParams,
  buildReasoningParams,
  resolveGeminiModelId,
  supportsCustomTemperature,
  temperatureRequestField,
  type ReasoningEffort,
} from "../convex/contentStudio/_modelCapabilities";
import {
  DEFAULT_ENERGY_USD_PER_UNIT,
  measuredTokensToEnergy,
} from "../convex/energy";
import { getModelPricing } from "../convex/ai/modelPricing";

/**
 * Per-model request parameters after the 2026-12-01 Gemini shutdown.
 * Chat previously sent reasoning_effort "none" and thinkingBudget 0 to
 * gemini-2.5-flash. Those fields are rejected by the replacement models.
 */

const SAMPLE_CONFIG = { maxTokens: 4096, temperature: 0.6 };

describe("chat thinking parameters per model", () => {
  it("keeps thinking off only for gemini-2.5-flash-lite", () => {
    expect(openAiCompatGeminiExtras("gemini-2.5-flash-lite")).toEqual({
      reasoning_effort: "none",
    });
    expect(aiSdkGoogleProviderOptions("gemini-2.5-flash-lite")).toEqual({
      google: { thinkingConfig: { thinkingBudget: 0 } },
    });
    expect(buildAiSdkThinkingConfig("google", "gemini-2.5-flash-lite")).toEqual({
      thinkingBudget: 0,
    });
  });

  it("does not send thinkingBudget 0 or reasoning_effort none to 3.x models", () => {
    for (const model of ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.8-flash", "gemini-3.1-pro-preview"]) {
      const extras = openAiCompatGeminiExtras(model);
      expect(extras.reasoning_effort).not.toBe("none");
      expect(JSON.stringify(extras)).not.toContain("thinkingBudget");
      const sdk = aiSdkGoogleProviderOptions(model);
      expect(sdk?.google.thinkingConfig).not.toHaveProperty("thinkingBudget");
    }
  });

  it("sends thinking_level minimal for gemini-3.5-flash-lite chat", () => {
    expect(buildChatThinkingParams("google", "gemini-3.5-flash-lite")).toEqual({
      reasoning_effort: "minimal",
    });
    expect(aiSdkGoogleProviderOptions("gemini-3.5-flash-lite")).toEqual({
      google: { thinkingConfig: { thinkingLevel: "minimal" } },
    });
  });

  it("sends thinking_level minimal for gemini-3.1-flash-lite chat", () => {
    expect(buildChatThinkingParams("google", "gemini-3.1-flash-lite")).toEqual({
      reasoning_effort: "minimal",
    });
    expect(aiSdkGoogleProviderOptions("gemini-3.1-flash-lite")).toEqual({
      google: { thinkingConfig: { thinkingLevel: "minimal" } },
    });
  });

  it("sends thinking_level low for gemini-3.8-flash because minimal is unsupported", () => {
    expect(buildChatThinkingParams("google", "gemini-3.8-flash")).toEqual({
      reasoning_effort: "low",
    });
    expect(aiSdkGoogleProviderOptions("gemini-3.8-flash")).toEqual({
      google: { thinkingConfig: { thinkingLevel: "low" } },
    });
  });

  it("resolves shut-down chat ids before building the request body", () => {
    expect(resolveGeminiModelId("gemini-2.5-flash")).toBe("gemini-3.5-flash-lite");
    const body = buildChatGenerationFields("google", "gemini-2.5-flash", SAMPLE_CONFIG);
    expect(body.model).toBe("gemini-3.5-flash-lite");
    expect(body.reasoning_effort).toBe("minimal");
    expect(body).not.toHaveProperty("temperature");
    expect(JSON.stringify(body)).not.toContain("thinkingBudget");
    expect(body.reasoning_effort).not.toBe("none");
  });
});

/**
 * Google OpenAI-compat rejects a body that carries both reasoning_effort and a
 * custom thinking_config. Walk the serialized request so nested extra_body
 * shapes cannot hide the second field.
 */
function thinkingControlFlags(body: unknown): {
  hasReasoningEffort: boolean;
  hasCustomThinkingConfig: boolean;
} {
  const json = JSON.stringify(body);
  return {
    hasReasoningEffort: /"reasoning_effort"\s*:/.test(json),
    hasCustomThinkingConfig:
      /"thinking_config"\s*:/.test(json) ||
      /"thinkingConfig"\s*:/.test(json) ||
      /"thinking_level"\s*:/.test(json) ||
      /"thinkingLevel"\s*:/.test(json) ||
      /"thinking_budget"\s*:/.test(json) ||
      /"thinkingBudget"\s*:/.test(json),
  };
}

function expectAtMostOneThinkingControl(body: unknown, label: string): void {
  const flags = thinkingControlFlags(body);
  expect(
    flags.hasReasoningEffort && flags.hasCustomThinkingConfig,
    `${label} sent reasoning_effort and a custom thinking config together: ${JSON.stringify(body)}`,
  ).toBe(false);
}

const SELECTABLE_AND_RETIRED_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.8-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.5-pro",
] as const;

/** Stored chatAiConfig rows that production and admin can still hold. */
const DB_CHAT_CONFIGS = [
  { primaryModel: "gemini-2.5-flash", maxTokens: 4096, temperature: 0.7 },
  { primaryModel: "gemini-2.5-pro", maxTokens: 2048, temperature: 0.4 },
  { primaryModel: "gemini-3.5-flash-lite", maxTokens: 4096, temperature: 0.6 },
  { primaryModel: "gemini-3.1-flash-lite", maxTokens: 4096, temperature: 0.6 },
  { primaryModel: "gemini-3.8-flash", maxTokens: 8192, temperature: 0.5 },
  { primaryModel: "gemini-2.5-flash-lite", maxTokens: 4096, temperature: 0.6 },
  { primaryModel: "gemini-3.5-flash-lite", maxTokens: 4096 },
] as const;

const CONTENT_STUDIO_EFFORTS: Array<ReasoningEffort | undefined> = [
  undefined,
  "none",
  "minimal",
  "low",
  "medium",
  "high",
];

describe("exclusive thinking control on Gemini request bodies", () => {
  it("keeps chat bodies to one thinking control for every selectable and retired model", () => {
    for (const dbConfig of DB_CHAT_CONFIGS) {
      for (const storedModel of SELECTABLE_AND_RETIRED_MODELS) {
        const body = {
          ...buildChatGenerationFields("google", storedModel, dbConfig),
          messages: [{ role: "user", content: "Zdravo" }],
          stream: true,
          stream_options: { include_usage: true },
        };
        expectAtMostOneThinkingControl(
          body,
          `chat stored=${dbConfig.primaryModel} request=${storedModel}`,
        );
        expect(body.model).toBe(resolveGeminiModelId(storedModel));
      }
    }
  });

  it("keeps feedback, llm.ts and content-studio bodies to one thinking control", () => {
    for (const storedModel of SELECTABLE_AND_RETIRED_MODELS) {
      const resolved = resolveGeminiModelId(storedModel);

      const feedbackBody = {
        model: resolved,
        messages: [{ role: "user", content: "feedback" }],
        response_format: { type: "json_object" },
        max_tokens: 900,
        ...buildChatThinkingParams("gemini", resolved),
      };
      expectAtMostOneThinkingControl(feedbackBody, `feedback ${storedModel}`);

      const llmBody = {
        model: "gemini-3.5-flash-lite",
        messages: [{ role: "user", content: "hello" }],
        max_tokens: 4096,
        ...buildChatThinkingParams("gemini", "gemini-3.5-flash-lite"),
      };
      expectAtMostOneThinkingControl(llmBody, `llm.ts ${storedModel}`);

      for (const effort of CONTENT_STUDIO_EFFORTS) {
        const studioBody = {
          model: resolved,
          messages: [{ role: "user", content: "studio" }],
          max_tokens: 2500,
          ...temperatureRequestField("gemini", resolved, 0.2),
          ...buildReasoningParams("gemini", storedModel, effort),
        };
        expectAtMostOneThinkingControl(
          studioBody,
          `contentStudio ${storedModel} effort=${String(effort)}`,
        );
      }
    }
  });

  it("keeps native vision and attachment SDK options on thinkingConfig only", () => {
    for (const storedModel of SELECTABLE_AND_RETIRED_MODELS) {
      const sdkOptions = aiSdkGoogleProviderOptions(storedModel);
      expectAtMostOneThinkingControl(sdkOptions ?? {}, `sdk ${storedModel}`);
      expect(JSON.stringify(sdkOptions ?? {})).not.toContain("reasoning_effort");

      const visionOptions = buildAiSdkThinkingConfig("google", storedModel)
        ? {
            providerOptions: {
              google: {
                thinkingConfig: buildAiSdkThinkingConfig("google", storedModel),
              },
            },
          }
        : {};
      expectAtMostOneThinkingControl(visionOptions, `vision ${storedModel}`);
      expect(JSON.stringify(visionOptions)).not.toContain("reasoning_effort");
    }
  });
});

describe("temperature support", () => {
  it("omits temperature for models that deprecated it", () => {
    expect(supportsCustomTemperature("google", "gemini-3.5-flash-lite")).toBe(false);
    expect(supportsCustomTemperature("google", "gemini-3.8-flash")).toBe(false);
    expect(supportsCustomTemperature("google", "gemini-3.6-flash")).toBe(false);
    expect(temperatureRequestField("google", "gemini-3.5-flash-lite", 0.6)).toEqual({});
  });

  it("still allows temperature on gemini-2.5-flash-lite and gemini-3.1-pro-preview", () => {
    expect(supportsCustomTemperature("google", "gemini-2.5-flash-lite")).toBe(true);
    expect(supportsCustomTemperature("google", "gemini-3.1-pro-preview")).toBe(true);
    expect(temperatureRequestField("google", "gemini-2.5-flash-lite", 0.6)).toEqual({
      temperature: 0.6,
    });
  });

  it("still allows temperature on gemini-3.1-flash-lite", () => {
    expect(supportsCustomTemperature("google", "gemini-3.1-flash-lite")).toBe(true);
    expect(temperatureRequestField("google", "gemini-3.1-flash-lite", 0.6)).toEqual({
      temperature: 0.6,
    });
  });
});

describe("chat energy parity after the flash replacement", () => {
  const usage = { inputTokens: 3824, outputTokens: 45 };
  const config = { usdPerEnergyUnit: DEFAULT_ENERGY_USD_PER_UNIT };

  it("keeps the 0.30 / 2.50 rates that define 1 Energy", () => {
    expect(getModelPricing("gemini-3.5-flash-lite")).toMatchObject({
      inputUsdPer1M: 0.30,
      outputUsdPer1M: 2.50,
    });
    expect(getModelPricing("gemini-2.5-flash")).toMatchObject({
      inputUsdPer1M: 0.30,
      outputUsdPer1M: 2.50,
    });
  });

  it("charges the same Energy for the old flash id and gemini-3.5-flash-lite", () => {
    const previous = measuredTokensToEnergy(usage, "gemini-2.5-flash", config);
    const next = measuredTokensToEnergy(usage, "gemini-3.5-flash-lite", config);
    expect(next).toBe(previous);
    expect(DEFAULT_ENERGY_USD_PER_UNIT).toBe(0.00166);
  });

  it("uses the 2027-01-01 rates for gemini-3.8-flash", () => {
    expect(getModelPricing("gemini-3.8-flash")).toMatchObject({
      inputUsdPer1M: 1.50,
      outputUsdPer1M: 7.50,
    });
    expect(getModelPricing("gemini-3.6-flash")).toMatchObject({
      inputUsdPer1M: 1.50,
      outputUsdPer1M: 7.50,
    });
  });
});
