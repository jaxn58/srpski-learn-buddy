/**
 * Model capability helpers for Gemini calls (Content Studio and chat).
 *
 * Pure functions, no Convex imports, so they can be unit-tested and reused by
 * the model evaluation script.
 *
 * Source of truth (verified 2026-12-31):
 *   - https://ai.google.dev/gemini-api/docs/deprecations
 *   - https://ai.google.dev/gemini-api/docs/openai  ("Thinking" section)
 *   - https://ai.google.dev/gemini-api/docs/thinking
 *   - https://ai.google.dev/gemini-api/docs/gemini-3
 *
 * Key facts:
 *   - gemini-2.5-flash and gemini-2.5-pro shut down on 2026-12-01. Google
 *     redirects those ids; this app resolves them to the replacement models
 *     before the request is sent.
 *   - gemini-2.5-flash-lite is not shut down and still accepts thinking off.
 *   - Every remaining Gemini 2.5 and Gemini 3.x model is a thinking model.
 *     Thinking tokens are billed as output tokens and count towards
 *     `max_tokens`.
 *   - `reasoning_effort: "none"` and `thinkingBudget: 0` are accepted only by
 *     Gemini 2.5 Flash-Lite. Gemini 3.x rejects both.
 *   - Gemini 3.x thinking is controlled with `thinking_level`. On the
 *     OpenAI-compatible endpoint, `reasoning_effort` maps onto that level.
 *   - Starting with Gemini 3.5 Flash-Lite, Gemini 3.6 Flash, Gemini 3.8 Flash
 *     and later models, `temperature` is deprecated and must not be sent.
 *     Gemini 3.1 models still accept it; Google recommends leaving the default.
 */

export type ReasoningEffort = "none" | "minimal" | "low" | "medium" | "high";

export type GeminiThinkingLevel = "minimal" | "low" | "medium" | "high";

/** Multiplier applied to the requested completion budget for thinking models. */
export const THINKING_MAX_TOKENS_MULTIPLIER = 4;

/** Lower bound for the inflated completion budget of thinking models. */
export const THINKING_MAX_TOKENS_FLOOR = 16_384;

/** Replacement for the shut-down Gemini 2.5 Flash chat/lector default. */
export const GEMINI_FLASH_DEFAULT_MODEL = "gemini-3.5-flash-lite";

/** Replacement for the shut-down Gemini 2.5 Pro creator default. */
export const GEMINI_PRO_DEFAULT_MODEL = "gemini-3.8-flash";

const SHUTDOWN_GEMINI_MODELS: Record<string, string> = {
  "gemini-2.5-flash": GEMINI_FLASH_DEFAULT_MODEL,
  "gemini-2.5-pro": GEMINI_PRO_DEFAULT_MODEL,
};

const GEMINI_THINKING_FAMILY = /^gemini-(?:2\.5|3)(?:[.-]|$)/;
/** Only 2.5 Flash-Lite still accepts thinking off. 2.5 Flash itself is shut down. */
const GEMINI_THINKING_OFF_ALLOWED = /^gemini-2\.5-flash-lite(?:-|$)/;
const GEMINI_3_FAMILY = /^gemini-3(?:[.-]|$)/;
/** Models whose migration notes require removing temperature entirely. */
const GEMINI_TEMPERATURE_UNSUPPORTED =
  /^gemini-(?:3\.(?:5|6|7|8)|4)(?:[.-]|$)|^gemini-(?:helium|4-)/;

function normalizeModel(model: string): string {
  return String(model || "").trim().toLowerCase();
}

/**
 * Map a shut-down Gemini id to the model Google now serves in its place.
 * Live ids, including gemini-2.5-flash-lite, are returned unchanged.
 */
export function resolveGeminiModelId(model: string): string {
  const normalized = normalizeModel(model);
  return SHUTDOWN_GEMINI_MODELS[normalized] ?? String(model || "").trim();
}

/** True for Gemini ids that Google shut down on 2026-12-01. */
export function isShutdownGeminiModel(model: string): boolean {
  return Object.prototype.hasOwnProperty.call(
    SHUTDOWN_GEMINI_MODELS,
    normalizeModel(model),
  );
}

/**
 * True for every Gemini model that runs with internal thinking
 * (2.5 Flash-Lite, 2.5 Pro, 3 Flash, 3.1 Pro, 3.5 ... 3.8 Flash, ...).
 * Shut-down ids are evaluated as their replacement model.
 */
export function isGeminiThinkingModel(provider: string, model: string): boolean {
  if (provider !== "gemini" && provider !== "google") return false;
  return GEMINI_THINKING_FAMILY.test(normalizeModel(resolveGeminiModelId(model)));
}

/**
 * True only for models where thinking can be switched off via
 * `reasoning_effort: "none"` or `thinkingBudget: 0`.
 * After the 2026-12-01 shutdown that is Gemini 2.5 Flash-Lite only.
 */
export function supportsThinkingOff(provider: string, model: string): boolean {
  if (provider !== "gemini" && provider !== "google") return false;
  return GEMINI_THINKING_OFF_ALLOWED.test(normalizeModel(resolveGeminiModelId(model)));
}

/** True for Gemini 3.x ids, including shut-down ids after replacement. */
export function isGemini3Model(provider: string, model: string): boolean {
  if (provider !== "gemini" && provider !== "google") return false;
  return GEMINI_3_FAMILY.test(normalizeModel(resolveGeminiModelId(model)));
}

/**
 * True when a custom `temperature` may still be sent.
 * Gemini 3.5 Flash-Lite, 3.6 Flash, 3.8 Flash and later reject or ignore it.
 */
export function supportsCustomTemperature(provider: string, model: string): boolean {
  if (provider !== "gemini" && provider !== "google") return true;
  return !GEMINI_TEMPERATURE_UNSUPPORTED.test(normalizeModel(resolveGeminiModelId(model)));
}

/**
 * Thinking levels accepted by a Gemini 3.x model.
 * gemini-3.8-flash and gemini-3.1-pro-preview do not accept `minimal`.
 */
export function supportedThinkingLevels(model: string): GeminiThinkingLevel[] {
  const id = normalizeModel(resolveGeminiModelId(model));
  if (!GEMINI_3_FAMILY.test(id)) return [];
  if (id === "gemini-3.8-flash" || id === "gemini-3.1-pro-preview") {
    return ["low", "medium", "high"];
  }
  return ["minimal", "low", "medium", "high"];
}

/**
 * Lowest supported thinking level for latency-sensitive chat.
 * Returns undefined when the model is not a Gemini 3.x thinking-level model.
 */
export function chatThinkingLevel(model: string): GeminiThinkingLevel | undefined {
  const levels = supportedThinkingLevels(model);
  if (levels.includes("minimal")) return "minimal";
  if (levels.includes("low")) return "low";
  return undefined;
}

function thinkingLevelForEffort(
  model: string,
  effort: Exclude<ReasoningEffort, "none">,
): GeminiThinkingLevel | undefined {
  const levels = supportedThinkingLevels(model);
  if (levels.length === 0) return undefined;
  if (effort === "minimal") {
    return levels.includes("minimal") ? "minimal" : "low";
  }
  if (levels.includes(effort)) return effort;
  return levels[levels.length - 1];
}

export type GeminiThinkingRequestParams = {
  reasoning_effort?: ReasoningEffort;
  extra_body?: {
    google: {
      thinking_config: {
        thinking_level: GeminiThinkingLevel;
      };
    };
  };
};

/**
 * Build the OpenAI-compat request fields that control thinking for the given
 * model. Returns an empty object when nothing should be sent (non-Gemini
 * provider, non-thinking model, or an unsupported "none" request).
 *
 * Gemini 2.5 uses `reasoning_effort` (mapped to thinking_budget).
 * Gemini 3.x uses `thinking_level`; `reasoning_effort` is also set because the
 * compatibility layer maps that field onto `thinking_level`.
 */
export function buildReasoningParams(
  provider: string,
  model: string,
  reasoningEffort: ReasoningEffort | undefined,
): GeminiThinkingRequestParams {
  if (!reasoningEffort) return {};
  const resolved = resolveGeminiModelId(model);
  if (!isGeminiThinkingModel(provider, resolved)) return {};
  if (reasoningEffort === "none") {
    return supportsThinkingOff(provider, resolved) ? { reasoning_effort: "none" } : {};
  }
  if (isGemini3Model(provider, resolved)) {
    const level = thinkingLevelForEffort(resolved, reasoningEffort);
    if (!level) return {};
    return {
      reasoning_effort: level,
      extra_body: {
        google: {
          thinking_config: { thinking_level: level },
        },
      },
    };
  }
  if (reasoningEffort === "minimal") {
    return { reasoning_effort: "low" };
  }
  return { reasoning_effort: reasoningEffort };
}

/**
 * Chat thinking fields. Flash chat previously disabled thinking on 2.5 Flash.
 * 2.5 Flash-Lite can still turn thinking off. Gemini 3.x cannot, so chat sends
 * the lowest supported thinking_level instead of thinkingBudget 0.
 */
export function buildChatThinkingParams(
  provider: string,
  model: string,
): GeminiThinkingRequestParams {
  const resolved = resolveGeminiModelId(model);
  if (supportsThinkingOff(provider, resolved)) {
    return { reasoning_effort: "none" };
  }
  const level = isGemini3Model(provider, resolved) ? chatThinkingLevel(resolved) : undefined;
  if (!level) return {};
  return buildReasoningParams(provider, resolved, level);
}

/** Native Google AI SDK thinkingConfig for chat and vision calls. */
export function buildAiSdkThinkingConfig(
  provider: string,
  model: string,
): { thinkingBudget: 0 } | { thinkingLevel: GeminiThinkingLevel } | undefined {
  const resolved = resolveGeminiModelId(model);
  if (supportsThinkingOff(provider, resolved)) {
    return { thinkingBudget: 0 };
  }
  const level = isGemini3Model(provider, resolved) ? chatThinkingLevel(resolved) : undefined;
  if (!level) return undefined;
  return { thinkingLevel: level };
}

/** Include temperature only when the target model still accepts a custom value. */
export function temperatureRequestField(
  provider: string,
  model: string,
  temperature: number | undefined,
): { temperature?: number } {
  if (temperature == null) return {};
  if (!supportsCustomTemperature(provider, model)) return {};
  return { temperature };
}

/**
 * Effective `max_tokens` for a request. Thinking models get an inflated budget
 * unless thinking was successfully disabled for that model.
 */
export function effectiveMaxTokens(params: {
  provider: string;
  model: string;
  requestedMaxTokens: number | undefined;
  defaultMaxTokens: number;
  reasoningEffort: ReasoningEffort | undefined;
}): number {
  const resolved = resolveGeminiModelId(params.model);
  const base =
    typeof params.requestedMaxTokens === "number" && params.requestedMaxTokens > 0
      ? params.requestedMaxTokens
      : params.defaultMaxTokens;
  if (!isGeminiThinkingModel(params.provider, resolved)) return base;
  const thinkingDisabled =
    params.reasoningEffort === "none" && supportsThinkingOff(params.provider, resolved);
  if (thinkingDisabled) return base;
  return Math.max(base * THINKING_MAX_TOKENS_MULTIPLIER, THINKING_MAX_TOKENS_FLOOR);
}
