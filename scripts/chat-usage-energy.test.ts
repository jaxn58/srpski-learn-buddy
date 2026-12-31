import { describe, expect, it } from "vitest";
import { tokenUsageFromProviderUsage } from "../convex/ai/chatConfig";
import {
  DEFAULT_ENERGY_USD_PER_UNIT,
  measuredTokensToEnergy,
} from "../convex/energy";

/**
 * Thinking tokens are billed as output.
 * https://ai.google.dev/gemini-api/docs/pricing
 * https://ai.google.dev/gemini-api/docs/thinking
 * https://ai.google.dev/api/generate-content#UsageMetadata
 */
const ENERGY = { usdPerEnergyUnit: DEFAULT_ENERGY_USD_PER_UNIT };
const MODEL = "gemini-3.5-flash-lite";

describe("chat usage counts thinking tokens as output", () => {
  it("adds reasoning_tokens when total_tokens shows they sit outside completion_tokens", () => {
    const usage = tokenUsageFromProviderUsage(
      {
        prompt_tokens: 3824,
        completion_tokens: 45,
        total_tokens: 3824 + 45 + 800,
        completion_tokens_details: { reasoning_tokens: 800 },
      },
      "google",
    );
    expect(usage).toEqual({ inputTokens: 3824, outputTokens: 845 });
    expect(measuredTokensToEnergy(usage, MODEL, ENERGY)).toBe(2);
    expect(
      measuredTokensToEnergy({ inputTokens: 3824, outputTokens: 45 }, MODEL, ENERGY),
    ).toBe(1);
  });

  it("adds thoughtsTokenCount when the native count is separate from candidates", () => {
    const usage = tokenUsageFromProviderUsage(
      {
        prompt_tokens: 2500,
        completion_tokens: 800,
        thoughtsTokenCount: 400,
      },
      "google",
    );
    expect(usage.outputTokens).toBe(1200);
  });

  it("does not add reasoning twice when completion_tokens already include it", () => {
    const usage = tokenUsageFromProviderUsage(
      {
        prompt_tokens: 1000,
        completion_tokens: 500,
        total_tokens: 1500,
        completion_tokens_details: { reasoning_tokens: 200 },
      },
      "google",
    );
    expect(usage.outputTokens).toBe(500);
  });

  it("does not add OpenAI reasoning_tokens on top of completion_tokens", () => {
    const usage = tokenUsageFromProviderUsage(
      {
        prompt_tokens: 1000,
        completion_tokens: 500,
        completion_tokens_details: { reasoning_tokens: 200 },
      },
      "openai",
    );
    expect(usage.outputTokens).toBe(500);
  });

  it("keeps AI SDK output tokens that already include reasoning", () => {
    const usage = tokenUsageFromProviderUsage(
      {
        inputTokens: 3824,
        outputTokens: 845,
        totalTokens: 3824 + 845,
        outputTokenDetails: { textTokens: 45, reasoningTokens: 800 },
        raw: {
          promptTokenCount: 3824,
          candidatesTokenCount: 45,
          thoughtsTokenCount: 800,
          totalTokenCount: 3824 + 45 + 800,
        },
      },
      "google",
    );
    expect(usage.outputTokens).toBe(845);
  });
});
