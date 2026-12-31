import type { ActionCtx } from "../_generated/server";
import { internal } from "../_generated/api";
import { generateText, streamText, stepCountIs } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { Id } from "../_generated/dataModel";
import type { TokenUsage } from "../energy";
import { buildChatTools } from "./chatTools";
import type { ChatSearchScope } from "./embeddings";
import {
  GEMINI_FLASH_DEFAULT_MODEL,
  buildAiSdkThinkingConfig,
  buildChatThinkingParams,
  resolveGeminiModelId,
  temperatureRequestField,
} from "../contentStudio/_modelCapabilities";

export type ChatAiConfig = {
  primaryProvider: string;
  primaryModel: string;
  fallbackProvider?: string;
  fallbackModel?: string;
  maxTokens: number;
  temperature?: number;
  useAgenticRag?: boolean;
  enableSemanticSearch?: boolean;
};

const DEFAULT_CONFIG: ChatAiConfig = {
  primaryProvider: "google",
  primaryModel: GEMINI_FLASH_DEFAULT_MODEL,
  fallbackProvider: "openai",
  fallbackModel: "gpt-4o-mini",
  maxTokens: 4096,
};

export async function resolveModelConfig(
  ctx: { runQuery: ActionCtx["runQuery"] }
): Promise<ChatAiConfig> {
  let dbConfig: ChatAiConfig | null = null;
  try {
    dbConfig = await ctx.runQuery(internal.admin.internalGetChatAiConfig, {});
  } catch {
    // DB config not available yet
  }

  const config = { ...(dbConfig ?? DEFAULT_CONFIG) };
  if (config.primaryProvider === "google") {
    config.primaryModel = resolveGeminiModelId(config.primaryModel);
  }
  if (config.fallbackProvider === "google" && config.fallbackModel) {
    config.fallbackModel = resolveGeminiModelId(config.fallbackModel);
  }

  const hasGoogle = !!process.env.GEMINI_API_KEY;
  const hasOpenAI = !!process.env.OPENAI_API_KEY;

  if (!hasGoogle && !hasOpenAI) {
    throw new Error(
      "No AI API key configured. Set GEMINI_API_KEY or OPENAI_API_KEY in Convex environment variables."
    );
  }

  if (config.primaryProvider === "google" && !hasGoogle) {
    config.primaryProvider = "openai";
    config.primaryModel = config.fallbackModel ?? "gpt-4o-mini";
  } else if (config.primaryProvider === "openai" && !hasOpenAI) {
    config.primaryProvider = "google";
    config.primaryModel = config.fallbackModel ?? GEMINI_FLASH_DEFAULT_MODEL;
  }

  return config;
}

type FetchParams = {
  url: string;
  model: string;
  apiKey: string;
  headers: Record<string, string>;
};

function buildFetchParams(provider: string, model: string): FetchParams {
  if (provider === "google") {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY not set");
    return {
      url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      model: resolveGeminiModelId(model),
      apiKey,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
    };
  }

  if (provider === "openai") {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("OPENAI_API_KEY not set");
    return {
      url: "https://api.openai.com/v1/chat/completions",
      model,
      apiKey,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
    };
  }

  throw new Error(`Unknown provider: ${provider}`);
}

type AiContentPart =
  | { type: "text"; text: string }
  | { type: "image"; image: string | URL; mediaType: string }
  | { type: "file"; data: string | URL; mediaType: string };

export type AiMessage = {
  role: "system" | "user" | "assistant";
  content: string | AiContentPart[];
};

export type StreamChatResult = {
  text: string;
  truncated: boolean;
  usage: TokenUsage | null;
  model: string;
};

/**
 * Provider usage fields that can carry thinking tokens.
 * Google bills thoughts as output. Native usage keeps thoughtsTokenCount
 * outside candidatesTokenCount. OpenAI-compat may report the same count as
 * completion_tokens_details.reasoning_tokens, sometimes already inside
 * completion_tokens and sometimes only in total_tokens.
 * Sources:
 *   https://ai.google.dev/gemini-api/docs/thinking
 *   https://ai.google.dev/api/generate-content#UsageMetadata
 *   https://ai.google.dev/gemini-api/docs/pricing ("including thinking tokens")
 */
export type ProviderTokenUsage = {
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
  thoughtsTokenCount?: number;
  thoughtTokenCount?: number;
  completion_tokens_details?: { reasoning_tokens?: number };
  inputTokens?: number;
  outputTokens?: number;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  reasoningTokens?: number;
  outputTokenDetails?: {
    textTokens?: number;
    reasoningTokens?: number;
  };
  raw?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
    totalTokenCount?: number;
  };
};

function finiteToken(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

/**
 * Input tokens plus billed output tokens, with thinking counted as output.
 * Does not add reasoning twice when completion_tokens or outputTokens
 * already include it.
 */
export function tokenUsageFromProviderUsage(
  usage: ProviderTokenUsage,
  provider?: string,
): TokenUsage {
  const inputTokens =
    finiteToken(usage.prompt_tokens) ??
    finiteToken(usage.inputTokens) ??
    finiteToken(usage.promptTokens) ??
    finiteToken(usage.raw?.promptTokenCount) ??
    0;
  const completionTokens =
    finiteToken(usage.completion_tokens) ??
    finiteToken(usage.completionTokens) ??
    finiteToken(usage.outputTokens) ??
    finiteToken(usage.raw?.candidatesTokenCount) ??
    0;
  const thinkingTokens =
    finiteToken(usage.completion_tokens_details?.reasoning_tokens) ??
    finiteToken(usage.thoughtsTokenCount) ??
    finiteToken(usage.thoughtTokenCount) ??
    finiteToken(usage.reasoningTokens) ??
    finiteToken(usage.outputTokenDetails?.reasoningTokens) ??
    finiteToken(usage.raw?.thoughtsTokenCount) ??
    0;
  const totalTokens =
    finiteToken(usage.total_tokens) ??
    finiteToken(usage.totalTokens) ??
    finiteToken(usage.raw?.totalTokenCount);
  const textTokens = finiteToken(usage.outputTokenDetails?.textTokens);

  let outputTokens = completionTokens;
  if (totalTokens != null && totalTokens > 0) {
    outputTokens = Math.max(completionTokens, totalTokens - inputTokens);
  } else if (thinkingTokens > 0) {
    const alreadyIncluded =
      textTokens != null && completionTokens >= textTokens + thinkingTokens;
    const openaiSubset =
      provider === "openai" && thinkingTokens <= completionTokens;
    if (!alreadyIncluded && !openaiSubset) {
      outputTokens = completionTokens + thinkingTokens;
    }
  }

  return {
    inputTokens: Math.max(0, inputTokens),
    outputTokens: Math.max(0, outputTokens),
  };
}

const FALLBACK_RESPONSE = "I'm sorry, I couldn't generate a response.";

/** OpenAI-compat Gemini chat/completions thinking fields for the resolved model. */
export function openAiCompatGeminiExtras(model: string): Record<string, unknown> {
  return buildChatThinkingParams("google", model);
}

/** AI SDK Google provider thinkingConfig for chat responses. */
export function aiSdkGoogleProviderOptions(model: string) {
  const thinkingConfig = buildAiSdkThinkingConfig("google", model);
  if (!thinkingConfig) return undefined;
  return {
    google: {
      thinkingConfig,
    },
  };
}

/** Resolved Gemini id plus sampling fields that the target model still accepts. */
export function buildChatGenerationFields(
  provider: string,
  model: string,
  config: Pick<ChatAiConfig, "maxTokens" | "temperature">,
): Record<string, unknown> {
  const resolved = provider === "google" ? resolveGeminiModelId(model) : model;
  return {
    model: resolved,
    max_tokens: config.maxTokens,
    ...temperatureRequestField(provider, resolved, config.temperature),
    ...(provider === "google" ? openAiCompatGeminiExtras(resolved) : {}),
  };
}

/**
 * finishReason "length" with only a few visible words is usually thinking-budget
 * exhaustion or provider quirks — not a real mid-answer cut-off.
 */
export function isGenuineOutputTruncation(
  finishReason: string | undefined | null,
  text: string,
  outputTokens: number | undefined,
  maxTokens: number
): boolean {
  if (finishReason !== "length") return false;
  const trimmed = text.trim();
  if (trimmed.length < 120) return false;
  if (outputTokens != null && outputTokens > 0 && outputTokens < Math.min(120, maxTokens * 0.25)) {
    return false;
  }
  return true;
}

export async function generateChatResponse(
  config: ChatAiConfig,
  messages: AiMessage[]
): Promise<string> {
  try {
    return await doGenerate(
      config.primaryProvider, config.primaryModel, config, messages
    );
  } catch (primaryError) {
    if (!config.fallbackProvider || !config.fallbackModel) throw primaryError;

    try {
      buildFetchParams(config.fallbackProvider, config.fallbackModel);
    } catch {
      throw primaryError;
    }

    console.warn(
      `Primary ${config.primaryProvider}/${config.primaryModel} failed, trying fallback:`,
      primaryError
    );

    return await doGenerate(
      config.fallbackProvider, config.fallbackModel, config, messages
    );
  }
}

function toOpenAiContent(content: string | AiContentPart[]): string | Array<Record<string, unknown>> {
  if (typeof content === "string") return content;
  return content.map((part) => {
    if (part.type === "text") return { type: "text", text: part.text };
    if (part.type === "image") {
      const imgSrc = part.image instanceof URL
        ? part.image.toString()
        : `data:${part.mediaType};base64,${part.image}`;
      return { type: "image_url", image_url: { url: imgSrc } };
    }
    const fileSrc = part.data instanceof URL
      ? part.data.toString()
      : `data:${part.mediaType};base64,${part.data}`;
    return { type: "image_url", image_url: { url: fileSrc } };
  });
}

async function doGenerate(
  provider: string,
  model: string,
  config: ChatAiConfig,
  messages: AiMessage[]
): Promise<string> {
  const params = buildFetchParams(provider, model);

  const response = await fetch(params.url, {
    method: "POST",
    headers: params.headers,
    body: JSON.stringify({
      ...buildChatGenerationFields(provider, params.model, config),
      messages: messages.map((m) => ({ role: m.role, content: toOpenAiContent(m.content) })),
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`AI API error (${provider}/${model}): ${response.status} - ${errorText}`);
  }

  const data = await response.json() as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  return data.choices?.[0]?.message?.content || "I'm sorry, I couldn't generate a response.";
}

export async function streamChatResponse(
  config: ChatAiConfig,
  messages: AiMessage[],
  onChunk: (delta: string) => Promise<void>
): Promise<StreamChatResult> {
  try {
    return await doStream(
      config.primaryProvider, config.primaryModel, config, messages, onChunk
    );
  } catch (primaryError) {
    if (!config.fallbackProvider || !config.fallbackModel) throw primaryError;

    try {
      buildFetchParams(config.fallbackProvider, config.fallbackModel);
    } catch {
      throw primaryError;
    }

    console.warn(
      `Primary stream ${config.primaryProvider}/${config.primaryModel} failed, trying fallback:`,
      primaryError
    );

    return await doStream(
      config.fallbackProvider, config.fallbackModel, config, messages, onChunk
    );
  }
}

async function doStream(
  provider: string,
  model: string,
  config: ChatAiConfig,
  messages: AiMessage[],
  onChunk: (delta: string) => Promise<void>
): Promise<StreamChatResult> {
  const params = buildFetchParams(provider, model);

  const response = await fetch(params.url, {
    method: "POST",
    headers: params.headers,
    body: JSON.stringify({
      ...buildChatGenerationFields(provider, params.model, config),
      messages: messages.map((m) => ({ role: m.role, content: toOpenAiContent(m.content) })),
      stream: true,
      stream_options: { include_usage: true },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`AI stream error (${provider}/${model}): ${response.status} - ${errorText}`);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error("No response body stream");

  const decoder = new TextDecoder();
  let fullText = "";
  let buffer = "";
  let finishReason: string | null = null;
  let usage: TokenUsage | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith("data: ")) continue;
      const data = trimmed.slice(6);
      if (data === "[DONE]") continue;

      try {
        const parsed = JSON.parse(data) as {
          choices?: Array<{ delta?: { content?: string }; finish_reason?: string | null }>;
          usage?: ProviderTokenUsage;
        };
        const delta = parsed.choices?.[0]?.delta?.content;
        if (delta) {
          fullText += delta;
          await onChunk(delta);
        }
        const reason = parsed.choices?.[0]?.finish_reason;
        if (reason) finishReason = reason;
        if (parsed.usage) {
          usage = tokenUsageFromProviderUsage(parsed.usage, provider);
        }
      } catch {
        // skip malformed SSE chunks
      }
    }
  }

  return {
    text: fullText || FALLBACK_RESPONSE,
    truncated: isGenuineOutputTruncation(
      finishReason,
      fullText,
      usage?.outputTokens,
      config.maxTokens
    ),
    usage,
    model,
  };
}

type SdkTextStream = {
  textStream: AsyncIterable<string>;
  finishReason: PromiseLike<string | undefined>;
  usage: PromiseLike<ProviderTokenUsage | undefined>;
};

async function collectSdkTextStream(
  result: SdkTextStream,
  model: string,
  maxTokens: number,
  onChunk: (delta: string) => Promise<void>,
  provider?: string,
): Promise<StreamChatResult> {
  let fullText = "";
  for await (const part of result.textStream) {
    if (part) {
      fullText += part;
      await onChunk(part);
    }
  }
  const finishReason = await result.finishReason;
  const rawUsage = await result.usage;
  const usage: TokenUsage | null = rawUsage
    ? tokenUsageFromProviderUsage(rawUsage, provider)
    : null;
  return {
    text: fullText || FALLBACK_RESPONSE,
    truncated: isGenuineOutputTruncation(
      finishReason,
      fullText,
      usage?.outputTokens,
      maxTokens
    ),
    usage,
    model,
  };
}

// ============= AGENTIC RAG (v6) =============

function getAiSdkModel(provider: string, model: string) {
  if (provider === "google") {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY not set");
    const google = createGoogleGenerativeAI({ apiKey });
    return google(resolveGeminiModelId(model));
  }
  if (provider === "openai") {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("OPENAI_API_KEY not set");
    const openai = createOpenAI({ apiKey });
    return openai(model);
  }
  throw new Error(`Unknown provider: ${provider}`);
}

/**
 * Stream a multimodal chat response via AI SDK (native Gemini API).
 * Used when the message contains file/image attachments that can't go
 * through the OpenAI-compatible REST endpoint.
 */
export async function streamMultimodalResponse(
  config: ChatAiConfig,
  messages: AiMessage[],
  onChunk: (delta: string) => Promise<void>
): Promise<StreamChatResult> {
  const sdkMessages = toAiSdkMessages(messages);
  const lastSdkMsg = sdkMessages[sdkMessages.length - 1];
  console.log("[streamMultimodal] Using:", config.primaryProvider, config.primaryModel,
    "messages:", sdkMessages.length,
    "lastRole:", lastSdkMsg?.role,
    "lastContentType:", Array.isArray(lastSdkMsg?.content) ? `array(${lastSdkMsg.content.length})` : typeof lastSdkMsg?.content);

  const model = getAiSdkModel(config.primaryProvider, config.primaryModel);

  try {
    const result = streamText({
      model,
      messages: sdkMessages,
      maxOutputTokens: config.maxTokens,
      ...temperatureRequestField(config.primaryProvider, config.primaryModel, config.temperature),
      providerOptions: aiSdkGoogleProviderOptions(config.primaryModel),
    });

    return await collectSdkTextStream(
      result,
      config.primaryModel,
      config.maxTokens,
      onChunk,
      config.primaryProvider,
    );
  } catch (primaryError) {
    if (!config.fallbackProvider || !config.fallbackModel) throw primaryError;

    console.warn(`Multimodal stream primary failed, trying fallback:`, primaryError);

    const fallbackModel = getAiSdkModel(config.fallbackProvider, config.fallbackModel);
    const result = streamText({
      model: fallbackModel,
      messages: toAiSdkMessages(messages),
      maxOutputTokens: config.maxTokens,
      ...temperatureRequestField(
        config.fallbackProvider ?? config.primaryProvider,
        config.fallbackModel ?? config.primaryModel,
        config.temperature,
      ),
      providerOptions: aiSdkGoogleProviderOptions(config.fallbackModel ?? config.primaryModel),
    });

    return await collectSdkTextStream(
      result,
      config.fallbackModel ?? config.primaryModel,
      config.maxTokens,
      onChunk,
      config.fallbackProvider ?? config.primaryProvider,
    );
  }
}

/**
 * Generate a chat response using Agentic RAG (tool-calling).
 * The AI decides which tools to invoke based on the conversation context.
 */
function toAiSdkMessages(messages: AiMessage[]): Array<{ role: "system"; content: string } | { role: "user"; content: string | Array<{ type: "text"; text: string } | { type: "image"; image: string | URL; mediaType: string } | { type: "file"; data: string | URL; mediaType: string }> } | { role: "assistant"; content: string }> {
  return messages.map((m) => {
    if (m.role === "user" && Array.isArray(m.content)) {
      return { role: "user" as const, content: m.content };
    }
    const text = typeof m.content === "string"
      ? m.content
      : m.content.filter((p): p is { type: "text"; text: string } => p.type === "text").map((p) => p.text).join("\n");
    return { role: m.role, content: text };
  });
}

export async function generateAgenticResponse(
  config: ChatAiConfig,
  messages: AiMessage[],
  ctx: ActionCtx,
  userId: Id<"users"> | undefined,
  learningLanguage: string,
  searchScope: ChatSearchScope = "both"
): Promise<string> {
  const model = getAiSdkModel(config.primaryProvider, config.primaryModel);
  const tools = buildChatTools(ctx, userId, learningLanguage, searchScope);

  try {
    const result = await generateText({
      model,
      messages: toAiSdkMessages(messages),
      tools,
      stopWhen: stepCountIs(5),
      maxOutputTokens: config.maxTokens,
      ...temperatureRequestField(config.primaryProvider, config.primaryModel, config.temperature),
      providerOptions: aiSdkGoogleProviderOptions(config.primaryModel),
    });

    return result.text || "I'm sorry, I couldn't generate a response.";
  } catch (primaryError) {
    if (!config.fallbackProvider || !config.fallbackModel) throw primaryError;

    console.warn(
      `Agentic primary ${config.primaryProvider}/${config.primaryModel} failed, trying fallback:`,
      primaryError
    );

    const fallbackModel = getAiSdkModel(config.fallbackProvider, config.fallbackModel);
    const result = await generateText({
      model: fallbackModel,
      messages: toAiSdkMessages(messages),
      tools,
      stopWhen: stepCountIs(5),
      maxOutputTokens: config.maxTokens,
      ...temperatureRequestField(
        config.fallbackProvider ?? config.primaryProvider,
        config.fallbackModel ?? config.primaryModel,
        config.temperature,
      ),
      providerOptions: aiSdkGoogleProviderOptions(config.fallbackModel ?? config.primaryModel),
    });

    return result.text || "I'm sorry, I couldn't generate a response.";
  }
}

/**
 * Stream a chat response using Agentic RAG (tool-calling).
 * Intermediate tool call results are not streamed; only the final text is.
 */
export async function streamAgenticResponse(
  config: ChatAiConfig,
  messages: AiMessage[],
  onChunk: (delta: string) => Promise<void>,
  ctx: ActionCtx,
  userId: Id<"users"> | undefined,
  learningLanguage: string,
  searchScope: ChatSearchScope = "both"
): Promise<StreamChatResult> {
  const model = getAiSdkModel(config.primaryProvider, config.primaryModel);
  const tools = buildChatTools(ctx, userId, learningLanguage, searchScope);

  try {
    const result = streamText({
      model,
      messages: toAiSdkMessages(messages),
      tools,
      stopWhen: stepCountIs(5),
      maxOutputTokens: config.maxTokens,
      ...temperatureRequestField(config.primaryProvider, config.primaryModel, config.temperature),
      providerOptions: aiSdkGoogleProviderOptions(config.primaryModel),
    });

    return await collectSdkTextStream(
      result,
      config.primaryModel,
      config.maxTokens,
      onChunk,
      config.primaryProvider,
    );
  } catch (primaryError) {
    if (!config.fallbackProvider || !config.fallbackModel) throw primaryError;

    console.warn(
      `Agentic stream primary failed, trying fallback:`,
      primaryError
    );

    const fallbackModel = getAiSdkModel(config.fallbackProvider, config.fallbackModel);
    const result = streamText({
      model: fallbackModel,
      messages: toAiSdkMessages(messages),
      tools,
      stopWhen: stepCountIs(5),
      maxOutputTokens: config.maxTokens,
      ...temperatureRequestField(
        config.fallbackProvider ?? config.primaryProvider,
        config.fallbackModel ?? config.primaryModel,
        config.temperature,
      ),
      providerOptions: aiSdkGoogleProviderOptions(config.fallbackModel ?? config.primaryModel),
    });

    return await collectSdkTextStream(
      result,
      config.fallbackModel ?? config.primaryModel,
      config.maxTokens,
      onChunk,
      config.fallbackProvider ?? config.primaryProvider,
    );
  }
}
