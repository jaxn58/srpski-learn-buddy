import { v } from "convex/values";
import { mutation, query, action, internalAction, internalQuery, internalMutation, QueryCtx, MutationCtx, ActionCtx } from "./_generated/server";
import { httpAction } from "./_generated/server";
import { api, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { assertLearnerAccountActive } from "./authz";
import { getFeatureAccessForUser } from "./featureAccess";
import { loadTeaserDailyLimit } from "./platform";
import {
  ATTACHMENT_PREVIEW_TEXT_CHAR_CAP,
  chargeEnergy,
  estimateEnergyCost,
  estimateTokensFromText,
  loadEnergyConfig,
  previewEnergyBandForChat,
  resolveChatEnergyCharge,
  type EnergyEstimateInput,
  type TokenUsage,
} from "./energy";
import { streamingComponent } from "./streaming";
import type { StreamId } from "@convex-dev/persistent-text-streaming";
import { resolveModelConfig, generateChatResponse, streamChatResponse, streamAgenticResponse, streamMultimodalResponse, type StreamChatResult } from "./ai/chatConfig";
import { embedText, filterByMinVectorScore, type ChatSearchScope } from "./ai/embeddings";
import { deleteMessageAttachmentBlobs } from "./lib/storageHelpers";
import { guessMimeFromFileName } from "./lib/attachmentMime";

// Central default system prompts by language (Emergency Fallback)
const EMERGENCY_FALLBACK_PROMPT = "You are a helpful Serbian language learning assistant. Please explain Serbian grammar and vocabulary clearly.";

const searchScopeValidator = v.union(
  v.literal("both"),
  v.literal("documents"),
  v.literal("knowledge"),
);

function getSystemPrompt(language: string = "en"): string {
  // If we ever need code fallbacks again, they go here. 
  // For now, we rely on the DB and use a minimal emergency string.
  return EMERGENCY_FALLBACK_PROMPT;
}

// Helper to get the current user
async function getCurrentUser(ctx: QueryCtx | MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;

  const user = await ctx.db
    .query("users")
    .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
    .first();
  if (user) {
    assertLearnerAccountActive(user);
  }
  return user;
}

// Sprachkurs (course tier) teaser: the number of Buddy questions allowed per
// day is admin-tunable via platformConfig (loadTeaserDailyLimit). Course users
// get a small preview of the Buddy as an upsell anchor; full Buddy access
// requires a buddy / basic / full package.

// Rate limiting configuration
const RATE_LIMITS = {
  beta: {
    messagesPerMinute: 10,
    messagesPerHour: 60,
    maxMessageLength: 1500,
    maxTokensOverride: 2048,
    maxTokensDetailed: 2048,
    maxTokensCompact: 1024,
  },
  paid: {
    messagesPerMinute: 20,
    messagesPerHour: 200,
    maxMessageLength: 3000,
  },
};

type ChatLimitProfile = "staff" | "paid" | "beta" | "restricted";

/** Minimum output tokens for paid detailed answers (e.g. full grammar walkthroughs). */
const PAID_DETAILED_MIN_TOKENS = 4096;

/** Minimum output tokens for image/PDF multimodal answers (vision needs room to explain). */
const MULTIMODAL_OUTPUT_TOKEN_FLOOR = 2048;

async function resolveChatLimitProfile(
  ctx: MutationCtx | QueryCtx,
  user: Doc<"users">
): Promise<ChatLimitProfile> {
  if (user.role === "admin" || user.role === "superadmin") {
    return "staff";
  }

  const access = await getFeatureAccessForUser(ctx, user._id);
  if (access.source === "beta") {
    return "beta";
  }

  const subscription = await ctx.db
    .query("userSubscriptions")
    .withIndex("by_user", (q) => q.eq("userId", user._id))
    .filter((q) => q.eq(q.field("status"), "active"))
    .first();

  if (subscription && subscription.planType !== "beta") {
    return "paid";
  }

  return "restricted";
}

function applyOutputTokenLimits(
  config: { maxTokens: number },
  opts: {
    chatLimitProfile: ChatLimitProfile;
    responseMode?: "compact" | "detailed";
    hasMultimodalAttachment: boolean;
  }
): void {
  const isDetailed = opts.responseMode === "detailed";
  const isPaidLike = opts.chatLimitProfile === "staff" || opts.chatLimitProfile === "paid";

  if (!isPaidLike) {
    let modeTokenCap = isDetailed
      ? RATE_LIMITS.beta.maxTokensDetailed
      : RATE_LIMITS.beta.maxTokensCompact;
    if (opts.hasMultimodalAttachment) {
      modeTokenCap = Math.max(modeTokenCap, MULTIMODAL_OUTPUT_TOKEN_FLOOR);
    }
    config.maxTokens = Math.min(config.maxTokens, modeTokenCap);
  } else if (isDetailed) {
    config.maxTokens = Math.max(config.maxTokens, PAID_DETAILED_MIN_TOKENS);
  } else if (opts.hasMultimodalAttachment) {
    config.maxTokens = Math.max(config.maxTokens, MULTIMODAL_OUTPUT_TOKEN_FLOOR);
  }
}

const DETAILED_RESPONSE_GUIDANCE =
  "\n\n[RESPONSE LENGTH GUIDANCE] This is a DETAILED answer request. Cover the topic thoroughly with examples, but if the subject is large (e.g. an entire unit's grammar), prioritize the most important concepts first and use clear sections. If you cannot cover everything in one answer, finish the current section cleanly, list what remains, and invite the user to ask for the next part. Never stop mid-sentence or mid-heading.";

const COMPACT_RESPONSE_GUIDANCE =
  "\n\n[RESPONSE LENGTH GUIDANCE] This is a COMPACT answer request. Keep your answer to 3-4 sentences maximum. Cover only the most essential information. No lengthy examples, no tables, no exhaustive lists.";

function getTruncationNotice(learningLanguage: string): string {
  switch (learningLanguage) {
    case "de":
      return "\n\n---\n\n*Die Antwort wurde aus Längengründen gekürzt. Schreib „Mach weiter“ oder nenne den Abschnitt, den du als Nächstes erklärt haben möchtest.*";
    default:
      return "\n\n---\n\n*This answer was shortened due to length limits. Write \"Continue\" or name the section you'd like explained next.*";
  }
}

async function finalizeStreamText(
  result: StreamChatResult,
  learningLanguage: string,
  append: (delta: string) => Promise<void>
): Promise<string> {
  if (!result.truncated) return result.text;
  const notice = getTruncationNotice(learningLanguage);
  await append(notice);
  return result.text + notice;
}

/** Returns midnight UTC (00:00:00.000) for the day that contains `nowMs`. */
function startOfDayUtc(nowMs: number): number {
  const d = new Date(nowMs);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

// Check rate limits for chat messages
async function checkRateLimit(
  ctx: MutationCtx,
  userId: Id<"users">,
  message: string,
  _responseMode?: "compact" | "detailed"
): Promise<{ allowed: boolean; reason?: string; chatLimitProfile?: ChatLimitProfile }> {
  const now = Date.now();
  const oneMinuteAgo = now - 60 * 1000;
  const oneHourAgo = now - 60 * 60 * 1000;

  const user = await ctx.db.get(userId);
  if (!user) {
    return { allowed: false, reason: "User not found" };
  }

  const chatLimitProfile = await resolveChatLimitProfile(ctx, user);
  const limits =
    chatLimitProfile === "staff" || chatLimitProfile === "paid"
      ? RATE_LIMITS.paid
      : RATE_LIMITS.beta;

  if (chatLimitProfile === "staff") {
    return { allowed: true, chatLimitProfile };
  }

  if (message.length > limits.maxMessageLength) {
    return {
      allowed: false,
      reason: `Message too long. Maximum ${limits.maxMessageLength} characters allowed.`,
      chatLimitProfile,
    };
  }

  const recentMessages = await ctx.db
    .query("chatMessages")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .filter((q) => q.gte(q.field("_creationTime"), oneMinuteAgo))
    .collect();

  if (recentMessages.length >= limits.messagesPerMinute) {
    return {
      allowed: false,
      reason: `Rate limit exceeded. Maximum ${limits.messagesPerMinute} messages per minute allowed. Please wait a moment.`,
      chatLimitProfile,
    };
  }

  const hourMessages = await ctx.db
    .query("chatMessages")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .filter((q) => q.gte(q.field("_creationTime"), oneHourAgo))
    .collect();

  if (hourMessages.length >= limits.messagesPerHour) {
    return {
      allowed: false,
      reason: `Rate limit exceeded. Maximum ${limits.messagesPerHour} messages per hour allowed. Please try again later.`,
      chatLimitProfile,
    };
  }

  const fiveMinutesAgo = now - 5 * 60 * 1000;
  const recentDuplicates = recentMessages.filter(
    (m) => m.content === message && m._creationTime >= fiveMinutesAgo
  );

  if (recentDuplicates.length >= 3) {
    return {
      allowed: false,
      reason: "Duplicate message detected. Please try a different message.",
      chatLimitProfile,
    };
  }

  return { allowed: true, chatLimitProfile };
}


// Get all chat sessions for current user
export const getSessions = query({
  args: {
    folderId: v.optional(v.union(v.id("chatFolders"), v.literal("uncategorized"))),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    if (args.folderId && args.folderId !== "uncategorized") {
      const sessions = await ctx.db
        .query("chatSessions")
        .withIndex("by_user_and_folder", (q) =>
          q.eq("userId", user._id).eq("folderId", args.folderId as Id<"chatFolders">)
        )
        .order("desc")
        .filter((q) => q.neq(q.field("archived"), true))
        .take(50);
      return sessions;
    }

    if (args.folderId === "uncategorized") {
      const sessions = await ctx.db
        .query("chatSessions")
        .withIndex("by_user", (q) => q.eq("userId", user._id))
        .order("desc")
        .filter((q) =>
          q.and(q.neq(q.field("archived"), true), q.eq(q.field("folderId"), undefined))
        )
        .take(50);
      return sessions;
    }

    // Use Convex .filter() + .take() to avoid loading all sessions into memory.
    // archived is optional (legacy docs have undefined), so we exclude only explicit true.
    const sessions = await ctx.db
      .query("chatSessions")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .order("desc")
      .filter((q) => q.neq(q.field("archived"), true))
      .take(50);

    return sessions;
  },
});

export const setSearchScope = mutation({
  args: {
    sessionId: v.id("chatSessions"),
    searchScope: searchScopeValidator,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== user._id) {
      throw new Error("Session not found");
    }

    await ctx.db.patch(args.sessionId, { searchScope: args.searchScope });
    return null;
  },
});

// Get messages for a session
export const getMessages = query({
  args: {
    sessionId: v.id("chatSessions"),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    // Verify session belongs to user
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== user._id) {
      return [];
    }

    const messages = await ctx.db
      .query("chatMessages")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .collect();

    return messages;
  },
});

export const getMessageAttachmentUrl = query({
  args: {
    sessionId: v.id("chatSessions"),
    messageId: v.id("chatMessages"),
  },
  returns: v.union(
    v.object({
      url: v.string(),
      mimeType: v.string(),
      fileName: v.string(),
    }),
    v.null()
  ),
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== user._id) {
      throw new Error("Session not found");
    }

    const message = await ctx.db.get(args.messageId);
    if (
      !message ||
      message.sessionId !== args.sessionId ||
      message.userId !== user._id
    ) {
      throw new Error("Message not found");
    }

    if (!message.attachmentStorageId) {
      return null;
    }

    const url = await ctx.storage.getUrl(message.attachmentStorageId);
    if (!url) {
      return null;
    }

    const fileName = message.attachmentFileName ?? "attachment";
    const mimeType =
      message.attachmentMimeType ?? guessMimeFromFileName(fileName);

    return { url, mimeType, fileName };
  },
});

// Create a new chat session
export const createSession = mutation({
  args: {
    title: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const created = await ctx.db.insert("chatSessions", {
      userId: user._id,
      title: args.title,
      archived: false,
      archivedAt: undefined,
    });

    return created;
  },
});

// Update session title
export const updateSession = mutation({
  args: {
    sessionId: v.id("chatSessions"),
    title: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== user._id) {
      throw new Error("Session not found");
    }

    await ctx.db.patch(args.sessionId, { title: args.title });
  },
});

// Archive a chat session (soft delete)
export const archiveSession = mutation({
  args: {
    sessionId: v.id("chatSessions"),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== user._id) {
      throw new Error("Session not found");
    }

    await ctx.db.patch(args.sessionId, { archived: true, archivedAt: Date.now() });

  },
});

// List archived sessions
export const getArchivedSessions = query({
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    return await ctx.db
      .query("chatSessions")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .order("desc")
      .filter((q) => q.eq(q.field("archived"), true))
      .take(50);
  },
});

// Delete a chat session and all its messages
export const deleteSession = mutation({
  args: {
    sessionId: v.id("chatSessions"),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== user._id) {
      throw new Error("Session not found");
    }

    if (!session.archived) {
      throw new Error("Cannot delete non-archived chat. Archive first.");
    }

    // Delete all messages in session
    const messages = await ctx.db
      .query("chatMessages")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .collect();

    for (const message of messages) {
      await ctx.db.delete(message._id);
    }

    await deleteMessageAttachmentBlobs(ctx, messages);

    // Delete session
    await ctx.db.delete(args.sessionId);

  },
});

// Add a message to a session
export const addMessage = mutation({
  args: {
    sessionId: v.id("chatSessions"),
    role: v.union(v.literal("user"), v.literal("assistant")),
    content: v.string(),
    unitContext: v.optional(v.number()),
    responseMode: v.optional(v.union(v.literal("compact"), v.literal("detailed"))),
    attachmentStorageId: v.optional(v.id("_storage")),
    attachmentFileName: v.optional(v.string()),
    attachmentMimeType: v.optional(v.string()),
    attachmentSizeBytes: v.optional(v.number()),
  },
  returns: v.id("chatMessages"),
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== user._id) {
      throw new Error("Session not found");
    }

    return await ctx.db.insert("chatMessages", {
      sessionId: args.sessionId,
      userId: user._id,
      role: args.role,
      content: args.content,
      unitContext: args.unitContext,
      responseMode: args.responseMode,
      attachmentStorageId: args.attachmentStorageId,
      attachmentFileName: args.attachmentFileName,
      attachmentMimeType: args.attachmentMimeType,
      attachmentSizeBytes: args.attachmentSizeBytes,
    });
  },
});

// Clear all messages in a session
export const clearSession = mutation({
  args: {
    sessionId: v.id("chatSessions"),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== user._id) {
      throw new Error("Session not found");
    }

    const messages = await ctx.db
      .query("chatMessages")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .collect();

    for (const message of messages) {
      await ctx.db.delete(message._id);
    }

    await deleteMessageAttachmentBlobs(ctx, messages);
  },
});

// Bulk delete empty "New Chat" sessions
export const bulkDeleteNewChats = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    // Limit to 100 to stay within system-operation bounds
    const sessions = await ctx.db
      .query("chatSessions")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .take(100);

    const newChatSessions = sessions.filter(s => s.title === "New Chat");
    let deletedCount = 0;

    for (const session of newChatSessions) {
      // Check if session has any messages
      const messages = await ctx.db
        .query("chatMessages")
        .withIndex("by_session", (q) => q.eq("sessionId", session._id))
        .first();

      // Only delete if empty (no messages)
      if (!messages) {
        await ctx.db.delete(session._id);
        deletedCount++;
      }
    }

    return { deletedCount };
  },
});

// Unarchive a chat session
export const unarchiveSession = mutation({
  args: {
    sessionId: v.id("chatSessions"),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== user._id) {
      throw new Error("Session not found");
    }

    await ctx.db.patch(args.sessionId, { archived: false, archivedAt: undefined });
  },
});

// Hard-delete an archived chat session and its messages
export const deleteArchivedSession = mutation({
  args: {
    sessionId: v.id("chatSessions"),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== user._id) {
      throw new Error("Session not found");
    }
    if (session.archived !== true) {
      throw new Error("Cannot hard-delete a non-archived chat.");
    }

    const messages = await ctx.db
      .query("chatMessages")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .collect();
    for (const message of messages) {
      await ctx.db.delete(message._id);
    }
    await ctx.db.delete(args.sessionId);
  },
});

export const batchDeleteArchivedSessions = mutation({
  args: {
    sessionIds: v.array(v.id("chatSessions")),
  },
  returns: v.object({ deleted: v.number() }),
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    let deleted = 0;
    for (const sessionId of args.sessionIds) {
      const session = await ctx.db.get(sessionId);
      if (!session || session.userId !== user._id || session.archived !== true) {
        continue;
      }
      const messages = await ctx.db
        .query("chatMessages")
        .withIndex("by_session", (q) => q.eq("sessionId", sessionId))
        .collect();
      for (const message of messages) {
        await ctx.db.delete(message._id);
      }
      await ctx.db.delete(sessionId);
      deleted++;
    }
    return { deleted };
  },
});

type ChatMessageDoc = Doc<"chatMessages">;
type ChatSessionDoc = Doc<"chatSessions">;

type AiMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

// AI Learn Buddy - Send message and get AI response

export const sendMessage = action({
  args: {
    sessionId: v.id("chatSessions"),
    message: v.string(),
    unitContext: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<{ message: string }> => {
    const session = await ctx.runQuery(internal.chat.getSessionById, { sessionId: args.sessionId });
    if (session?.archived) {
      throw new Error("Cannot send messages to an archived chat.");
    }

    // Check rate limits before proceeding
    try {
      await ctx.runMutation(api.chat.checkMessageRateLimit, {
        sessionId: args.sessionId,
        message: args.message,
      });
    } catch (error) {
      // Rate limit error - throw it to the frontend
      throw error;
    }

    // Early guard: at least one provider key must be configured. The concrete
    // provider/model selection and validation happens in resolveModelConfig.
    if (!process.env.OPENAI_API_KEY && !process.env.GEMINI_API_KEY) {
      throw new Error("No AI API key configured. Please set OPENAI_API_KEY or GEMINI_API_KEY in Convex environment variables.");
    }

    // Save user message first
    await ctx.runMutation(api.chat.addMessage, {
      sessionId: args.sessionId,
      role: "user",
      content: args.message,
      unitContext: args.unitContext,
    });

    // Get recent chat history for context
    const history: ChatMessageDoc[] = await ctx.runQuery(api.chat.getMessages, {
      sessionId: args.sessionId as Id<"chatSessions">,
    });

    // Determine user language
    const user = await ctx.runQuery(api.users.me, {});
    if (user) {
      assertLearnerAccountActive(user);
    }
    const learningLanguage = user?.learningLanguage || "en";
    let languageName: string;
    switch (learningLanguage) {
      case "de":
        languageName = "German";
        break;
      case "en":
        languageName = "English";
        break;
      case "es":
        languageName = "Spanish"; 
        break;
      case "fr":
        languageName = "French"; 
        break;
      default:
        languageName = "English"; 
    }

    // Build system prompt (admin-configurable with fallback)
    let promptDoc;
    try {
      // Always use the base "default" prompt, dynamic instruction handles the rest
      promptDoc = await ctx.runQuery(internal.admin.internalGetChatPromptByName, { name: "default" });
    } catch (e) {
      // swallow and rely on fallback
    }
    
    const basePrompt = promptDoc?.content || getSystemPrompt(learningLanguage);
    
    const userName = user?.name || "";
    const systemPrompt = basePrompt
      .replace(/\[LANGUAGE\]/g, languageName)
      .replace(/\[USER_NAME\]/g, userName);

    // Prepare messages for the AI
    const recentHistory: ChatMessageDoc[] = history.slice(-8);
    const messages: AiMessage[] = [
      { role: "system", content: systemPrompt },
      ...recentHistory.map((msg) => ({
        role: msg.role,
        content: msg.content,
      })),
    ];

    // Resolve the admin-configured model (single source of truth: chatAiConfig)
    // and generate the response via the shared helper. This avoids hardcoding a
    // model/provider here and keeps fallback handling consistent with the
    // streaming path.
    const config = await resolveModelConfig(ctx);
    const assistantMessage = await generateChatResponse(config, messages);

    // Save assistant response
    await ctx.runMutation(api.chat.addMessage, {
      sessionId: args.sessionId,
      role: "assistant",
      content: assistantMessage,
    });

    // Update session title if it's still "New Chat"
    const sessionForTitle: ChatSessionDoc | null = await ctx.runQuery(internal.chat.getSessionById, {
      sessionId: args.sessionId as Id<"chatSessions">,
    });
    if (sessionForTitle?.title === "New Chat" && history.length <= 1) {
      const title = args.message.slice(0, 20) + (args.message.length > 20 ? "..." : "");
      await ctx.runMutation(api.chat.updateSession, {
        sessionId: args.sessionId,
        title,
      });
    }

    return { message: assistantMessage };
  },
});

// Get session by ID (internal helper for server-side actions only).
// SECURITY: was a public query with no ownership check (enumerable). Now internal.
export const getSessionById = internalQuery({
  args: { sessionId: v.id("chatSessions") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.sessionId);
  },
});

// Internal helper: load a chat message for server-side ownership verification
// in the streaming HTTP action.
export const internalGetChatMessage = internalQuery({
  args: { messageId: v.id("chatMessages") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.messageId);
  },
});

// ============= STREAMING CHAT =============

export const checkMessageRateLimit = mutation({
  args: {
    sessionId: v.id("chatSessions"),
    message: v.string(),
    responseMode: v.optional(v.union(v.literal("compact"), v.literal("detailed"))),
    // Energy estimation inputs (Phase 3). The frontend must declare what kind
    // of action it is about to trigger so we can charge accurately.
    hasImageAttachment: v.optional(v.boolean()),
    hasFileAttachment: v.optional(v.boolean()),
    attachmentBytes: v.optional(v.number()),
    attachmentPageCount: v.optional(v.number()),
    attachmentTextChars: v.optional(v.number()),
    // Whether the request will trigger RAG (unit context or semantic search).
    // The Buddy enables RAG by default for paid users in the streaming HTTP
    // action; the frontend forwards that intent here.
    ragHinted: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== user._id) {
      throw new Error("Session not found");
    }

    // Feature-tier gating (Phase 2). The Buddy is only included in the buddy /
    // basic / full packages. The language course (`course` tier) gets a small
    // daily teaser instead of full Buddy access.
    const access = await getFeatureAccessForUser(ctx, user._id);
    if (!access.features.buddyChat && !access.features.teaser) {
      throw new Error("The AI Buddy is not included in your current plan.");
    }
    const isTeaserOnly = access.features.teaser && !access.features.buddyChat;
    if (isTeaserOnly) {
      const teaserDailyLimit = await loadTeaserDailyLimit(ctx);
      const teaserDayStart = startOfDayUtc(Date.now());
      const teaserMessagesToday = await ctx.db
        .query("chatMessages")
        .withIndex("by_user", (q) => q.eq("userId", user._id))
        .filter((q) =>
          q.and(
            q.gte(q.field("_creationTime"), teaserDayStart),
            q.eq(q.field("role"), "user")
          )
        )
        .collect();
      if (teaserMessagesToday.length >= teaserDailyLimit) {
        throw new Error(
          `Daily preview limit reached. The language course includes ${teaserDailyLimit} AI Buddy questions per day. Upgrade to a Buddy plan for full access.`
        );
      }
    }

    const rateLimitResult = await checkRateLimit(ctx, user._id, args.message, args.responseMode);
    if (!rateLimitResult.allowed) {
      throw new Error(rateLimitResult.reason || "Rate limit exceeded");
    }

    // Energy pre-check: block only when the effective spendable balance is
    // exhausted. Prior debt is subtracted from `available` already
    // (see `deriveEnergyBalance`) and is settled implicitly by the next
    // successful charge, so a positive `available` means the user can proceed.
    let energyEstimateMin = 0;
    let energyEstimateMax = 0;
    let energyEstimateMid = 0;
    if (!isTeaserOnly && !access.energy.unlimited) {
      if (access.energy.available <= 0) {
        throw new Error(
          access.energy.debtBalance > 0
            ? `Outstanding AI Energy debt of ${access.energy.debtBalance}. Top up to continue.`
            : "AI Energy exhausted. Top up or wait for the monthly reset."
        );
      }

      const cfg = await loadEnergyConfig(ctx);
      const aiConfig = await ctx.db.query("chatAiConfig").first();
      const modelName = aiConfig?.primaryModel ?? "gemini-3.5-flash-lite";
      const estInput: EnergyEstimateInput = {
        responseMode: args.responseMode,
        ragUsed: args.ragHinted ?? false,
        hasImageAttachment: args.hasImageAttachment ?? false,
        hasFileAttachment: args.hasFileAttachment ?? false,
        attachmentBytes: args.attachmentBytes ?? 0,
        attachmentPageCount: args.attachmentPageCount,
        attachmentTextChars: args.attachmentTextChars,
      };
      const band = previewEnergyBandForChat(cfg, estInput, modelName);
      energyEstimateMin = band.costMin;
      energyEstimateMax = band.costMax;
      energyEstimateMid = band.costMid;
    }

    return {
      allowed: true,
      isPaidUser:
        rateLimitResult.chatLimitProfile === "staff" ||
        rateLimitResult.chatLimitProfile === "paid",
      energyEstimate: energyEstimateMid,
      energyEstimateMin,
      energyEstimateMax,
      energyAvailable: access.energy.unlimited ? null : access.energy.available,
      energyDebtBalance: access.energy.unlimited ? 0 : access.energy.debtBalance,
    };
  },
});

export const addStreamingAssistantMessage = mutation({
  args: {
    sessionId: v.id("chatSessions"),
    // Kept for backwards compatibility with the client signature, but the value
    // is ignored: the owner is derived from the authenticated identity.
    userId: v.id("users"),
    streamId: v.string(),
  },
  handler: async (ctx, args) => {
    // SECURITY: require auth and verify the session belongs to the caller.
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== user._id) {
      throw new Error("Session not found");
    }

    return await ctx.db.insert("chatMessages", {
      sessionId: args.sessionId,
      userId: user._id,
      role: "assistant",
      content: "",
      streamId: args.streamId,
    });
  },
});

// SECURITY: only invoked server-side from the streaming HTTP action; converted
// from a public mutation to internal so it cannot be called directly to charge
// another user's energy.
export const finalizeStreamedMessage = internalMutation({
  args: {
    messageId: v.id("chatMessages"),
    content: v.string(),
    responseMode: v.optional(v.union(v.literal("compact"), v.literal("detailed"))),
    searchScope: v.optional(searchScopeValidator),
    ragUsed: v.optional(v.boolean()),
    hasImageAttachment: v.optional(v.boolean()),
    hasFileAttachment: v.optional(v.boolean()),
    attachmentBytes: v.optional(v.number()),
    attachmentPageCount: v.optional(v.number()),
    attachmentTextChars: v.optional(v.number()),
    modelName: v.optional(v.string()),
    inputTokens: v.optional(v.number()),
    outputTokens: v.optional(v.number()),
    inputCharEstimate: v.optional(v.number()),
    /** False when the model returned no text and only the failure placeholder is stored. */
    billable: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.messageId, {
      content: args.content,
      ...(args.searchScope !== undefined ? { searchScope: args.searchScope } : {}),
    });

    if (args.billable === false) {
      return;
    }

    if (!args.content || args.content.trim().length === 0) {
      return;
    }

    const message = await ctx.db.get(args.messageId);
    if (!message) {
      return;
    }

    const access = await getFeatureAccessForUser(ctx, message.userId);
    if (access.energy.unlimited) {
      return;
    }
    if (access.features.teaser && !access.features.buddyChat) {
      return;
    }

    const cfg = await loadEnergyConfig(ctx);
    const aiConfig = await ctx.db.query("chatAiConfig").first();
    const modelName = args.modelName ?? aiConfig?.primaryModel ?? "gemini-3.5-flash-lite";

    const chargeInput: EnergyEstimateInput = {
      responseMode: args.responseMode,
      ragUsed: args.ragUsed ?? false,
      hasImageAttachment: args.hasImageAttachment ?? false,
      hasFileAttachment: args.hasFileAttachment ?? false,
      attachmentBytes: args.attachmentBytes ?? 0,
      attachmentPageCount: args.attachmentPageCount,
      attachmentTextChars: args.attachmentTextChars,
    };
    const flatEstimate = estimateEnergyCost(cfg, chargeInput);

    const hasMeasuredUsage =
      args.inputTokens != null &&
      args.outputTokens != null &&
      (args.inputTokens > 0 || args.outputTokens > 0);

    let usage: TokenUsage;
    if (hasMeasuredUsage) {
      usage = { inputTokens: args.inputTokens!, outputTokens: args.outputTokens! };
    } else {
      usage = estimateTokensFromText(
        args.inputCharEstimate ?? 0,
        args.content.length
      );
    }

    const actualCost = resolveChatEnergyCharge(
      cfg,
      chargeInput,
      usage,
      hasMeasuredUsage,
      modelName,
    );

    const previewBand = previewEnergyBandForChat(cfg, {
      ...chargeInput,
      attachmentPageCount: args.attachmentPageCount,
      attachmentTextChars: args.attachmentTextChars,
    }, modelName);

    const chargeResult = await chargeEnergy(ctx, message.userId, actualCost, {
      actionType: flatEstimate.actionType,
      ragUsed: flatEstimate.ragUsed,
      messageId: args.messageId,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      estimatedEnergyCost: previewBand.costMid,
      actualEnergyCost: actualCost,
    });
  },
});

/**
 * Live cost preview for the UI. Lightweight pure query – callers pass the
 * intended action shape and get back the energy cost plus current balance.
 * Used by the chat composer (mode toggle, send-button hint, upload pre-check).
 */
export const estimateEnergyForAction = query({
  args: {
    responseMode: v.optional(v.union(v.literal("compact"), v.literal("detailed"))),
    hasImageAttachment: v.optional(v.boolean()),
    hasFileAttachment: v.optional(v.boolean()),
    attachmentBytes: v.optional(v.number()),
    attachmentPageCount: v.optional(v.number()),
    attachmentTextChars: v.optional(v.number()),
    ragHinted: v.optional(v.boolean()),
  },
  returns: v.object({
    cost: v.number(),
    costMin: v.number(),
    costMax: v.number(),
    actionType: v.union(
      v.literal("compact"),
      v.literal("detailed"),
      v.literal("photo_scan"),
      v.literal("document_analysis"),
    ),
    available: v.union(v.number(), v.null()),
    debtBalance: v.number(),
    unlimited: v.boolean(),
    teaserOnly: v.boolean(),
    enough: v.boolean(),
    uploadMaxFileBytes: v.number(),
    breakdown: v.object({
      base: v.number(),
      ragSurcharge: v.number(),
      visionSurcharge: v.number(),
      uploadSurcharge: v.number(),
    }),
  }),
  handler: async (ctx, args) => {
    const cfg = await loadEnergyConfig(ctx);
    const aiConfig = await ctx.db.query("chatAiConfig").first();
    const modelName = aiConfig?.primaryModel ?? "gemini-3.5-flash-lite";
    const flatEstimate = estimateEnergyCost(cfg, {
      responseMode: args.responseMode,
      ragUsed: args.ragHinted ?? false,
      hasImageAttachment: args.hasImageAttachment ?? false,
      hasFileAttachment: args.hasFileAttachment ?? false,
      attachmentBytes: args.attachmentBytes ?? 0,
      attachmentPageCount: args.attachmentPageCount,
      attachmentTextChars: args.attachmentTextChars,
    });
    const band = previewEnergyBandForChat(cfg, {
      responseMode: args.responseMode,
      ragUsed: args.ragHinted ?? false,
      hasImageAttachment: args.hasImageAttachment ?? false,
      hasFileAttachment: args.hasFileAttachment ?? false,
      attachmentBytes: args.attachmentBytes ?? 0,
      attachmentPageCount: args.attachmentPageCount,
      attachmentTextChars: args.attachmentTextChars,
    }, modelName);

    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return {
        cost: band.costMid,
        costMin: band.costMin,
        costMax: band.costMax,
        actionType: flatEstimate.actionType,
        available: null,
        debtBalance: 0,
        unlimited: false,
        teaserOnly: false,
        enough: false,
        uploadMaxFileBytes: cfg.uploadMaxFileBytes,
        breakdown: flatEstimate.breakdown,
      };
    }
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .first();
    if (!user) {
      return {
        cost: band.costMid,
        costMin: band.costMin,
        costMax: band.costMax,
        actionType: flatEstimate.actionType,
        available: null,
        debtBalance: 0,
        unlimited: false,
        teaserOnly: false,
        enough: false,
        uploadMaxFileBytes: cfg.uploadMaxFileBytes,
        breakdown: flatEstimate.breakdown,
      };
    }

    const access = await getFeatureAccessForUser(ctx, user._id);
    const teaserOnly = access.features.teaser && !access.features.buddyChat;
    const available = access.energy.unlimited ? null : access.energy.available;
    // `enough` mirrors the pre-check gate in `chat.send*`: the send button is
    // only blocked when the effective spendable balance is truly exhausted.
    // Carried debt alone is not a blocker anymore – the next successful charge
    // sweeps it together with the new action.
    const enough =
      access.energy.unlimited ||
      teaserOnly ||
      access.energy.available > 0;

    return {
      cost: band.costMid,
      costMin: band.costMin,
      costMax: band.costMax,
      actionType: flatEstimate.actionType,
      available,
      debtBalance: access.energy.debtBalance,
      unlimited: access.energy.unlimited,
      teaserOnly,
      enough,
      uploadMaxFileBytes: cfg.uploadMaxFileBytes,
      breakdown: flatEstimate.breakdown,
    };
  },
});

// Build a compact RAG context block from unit data
async function buildUnitContextBlock(
  ctx: QueryCtx,
  unitNumber: number,
  learningLanguage: string,
  userId?: Id<"users">
): Promise<string | null> {
  const vocab = await ctx.db
    .query("courseVocabulary")
    .withIndex("by_unit", (q) => q.eq("unitNumber", unitNumber))
    .collect();

  if (vocab.length === 0) return null;

  const langKey = learningLanguage as "en" | "de" | "es" | "fr";
  const noteKey = `note${learningLanguage.charAt(0).toUpperCase()}${learningLanguage.slice(1)}` as
    "noteEn" | "noteDe" | "noteEs" | "noteFr";

  const vocabLines = vocab.slice(0, 30).map((v) => {
    const translation = v[langKey] || v.en || "";
    const gender = v.gender ? ` (${v.gender})` : "";
    const pron = v.pronunciation ? ` [${v.pronunciation}]` : "";
    const note = v[noteKey] || v.noteEn || "";
    const noteStr = note ? ` — ${note}` : "";
    return `- ${v.serbian}${gender}${pron} = ${translation}${noteStr}`;
  });

  let metadata = await ctx.db
    .query("unitMetadata")
    .withIndex("by_unit_lang", (q) =>
      q.eq("unitNumber", unitNumber).eq("language", learningLanguage)
    )
    .first();
  if (!metadata && learningLanguage !== "en") {
    metadata = await ctx.db
      .query("unitMetadata")
      .withIndex("by_unit_lang", (q) =>
        q.eq("unitNumber", unitNumber).eq("language", "en")
      )
      .first();
  }

  const unitTitle = metadata?.title ?? `Unit ${unitNumber}`;

  const sections: string[] = [
    `[UNIT CONTEXT: ${unitTitle} (Unit ${unitNumber})]`,
    "",
    "Key vocabulary for this unit:",
    ...vocabLines,
  ];

  let grammarContent = await ctx.db
    .query("unitContent")
    .withIndex("by_unit_lang_type", (q) =>
      q.eq("unitNumber", unitNumber).eq("language", learningLanguage).eq("contentType", "grammar")
    )
    .first();
  if (!grammarContent && learningLanguage !== "en") {
    grammarContent = await ctx.db
      .query("unitContent")
      .withIndex("by_unit_lang_type", (q) =>
        q.eq("unitNumber", unitNumber).eq("language", "en").eq("contentType", "grammar")
      )
      .first();
  }
  if (grammarContent?.content) {
    sections.push("", "Grammar:", grammarContent.content.slice(0, 3000));
  }

  let phrasesContent = await ctx.db
    .query("unitContent")
    .withIndex("by_unit_lang_type", (q) =>
      q.eq("unitNumber", unitNumber).eq("language", learningLanguage).eq("contentType", "phrases")
    )
    .first();
  if (!phrasesContent && learningLanguage !== "en") {
    phrasesContent = await ctx.db
      .query("unitContent")
      .withIndex("by_unit_lang_type", (q) =>
        q.eq("unitNumber", unitNumber).eq("language", "en").eq("contentType", "phrases")
      )
      .first();
  }
  if (phrasesContent?.content) {
    sections.push("", "Key phrases:", phrasesContent.content.slice(0, 1500));
  }

  let dialoguesContent = await ctx.db
    .query("unitContent")
    .withIndex("by_unit_lang_type", (q) =>
      q.eq("unitNumber", unitNumber).eq("language", learningLanguage).eq("contentType", "dialogues")
    )
    .first();
  if (!dialoguesContent && learningLanguage !== "en") {
    dialoguesContent = await ctx.db
      .query("unitContent")
      .withIndex("by_unit_lang_type", (q) =>
        q.eq("unitNumber", unitNumber).eq("language", "en").eq("contentType", "dialogues")
      )
      .first();
  }
  if (dialoguesContent?.content) {
    sections.push("", "Example dialogues:", dialoguesContent.content.slice(0, 1500));
  }

  if (userId) {
    const vocabProgress = await ctx.db
      .query("vocabularyProgress")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();

    if (vocabProgress.length > 0) {
      const vocabIds = new Set(vocab.map((v) => v._id));
      const weakProgress = vocabProgress.filter(
        (vp) => vocabIds.has(vp.courseVocabularyId) && !vp.mastered && vp.incorrectAnswerCount > 0
      );

      if (weakProgress.length > 0) {
        const weakWords = await Promise.all(
          weakProgress.slice(0, 10).map((wp) => ctx.db.get(wp.courseVocabularyId))
        );
        const weakList = weakWords
          .filter(Boolean)
          .map((w) => w!.serbian)
          .join(", ");
        if (weakList) {
          sections.push("", "Words the user struggles with:", weakList);
        }
      }
    }

    const userProgress = await ctx.db
      .query("userProgress")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    if (userProgress) {
      const user = await ctx.db.get(userId);
      const completedStr = userProgress.completedUnits.length > 0
        ? userProgress.completedUnits.sort((a, b) => a - b).join(", ")
        : "none";
      const xp = user?.totalXP ?? 0;
      sections.push(
        "",
        `[USER PROFILE] Unit ${userProgress.currentUnit} | Completed: ${completedStr} | XP: ${xp}`
      );
    }

    if (unitNumber > 1) {
      const prevUnits = [unitNumber - 1, unitNumber - 2].filter((u) => u >= 1);
      const prevVocabLines: string[] = [];
      for (const pu of prevUnits) {
        const prevVocab = await ctx.db
          .query("courseVocabulary")
          .withIndex("by_unit", (q) => q.eq("unitNumber", pu))
          .collect();
        const lines = prevVocab.slice(0, 15).map((v) => {
          const translation = v[langKey] || v.en || "";
          return `- ${v.serbian} = ${translation}`;
        });
        prevVocabLines.push(...lines);
      }
      if (prevVocabLines.length > 0) {
        sections.push("", "Previously learned vocabulary:", ...prevVocabLines);
      }
    }
  }

  sections.push("", "[END UNIT CONTEXT]");
  return sections.join("\n");
}

// @ts-ignore TS2589
export const getUnitContextBlock = query({
  args: {
    unitNumber: v.number(),
    learningLanguage: v.string(),
    userId: v.optional(v.id("users")),
  },
  handler: async (ctx, args) => {
    return await buildUnitContextBlock(ctx, args.unitNumber, args.learningLanguage, args.userId);
  },
});

// SECURITY: internal-only. The streaming HTTP action derives `userId` from the
// authenticated Clerk identity (not the request body) before calling this.
export const getStreamContext = internalQuery({
  args: {
    sessionId: v.id("chatSessions"),
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.userId);
    if (!user) return null;

    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== args.userId) return null;
    if (session.archived) return null;

    const learningLanguage = user.learningLanguage || "en";
    let languageName: string;
    switch (learningLanguage) {
      case "de": languageName = "German"; break;
      case "en": languageName = "English"; break;
      case "es": languageName = "Spanish"; break;
      case "fr": languageName = "French"; break;
      default: languageName = "English";
    }

    const history = await ctx.db
      .query("chatMessages")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .collect();

    const recentHistory = history
      .filter((msg) => msg.content.trim() !== "")
      .slice(-8)
      .map((msg) => ({
        role: msg.role as "user" | "assistant",
        content: msg.content,
      }));

    let unitContextBlock: string | null = null;
    const lastUserMsgWithUnit = [...history]
      .reverse()
      .find((m) => m.role === "user" && m.unitContext != null);

    if (lastUserMsgWithUnit?.unitContext != null) {
      unitContextBlock = await buildUnitContextBlock(
        ctx,
        lastUserMsgWithUnit.unitContext,
        learningLanguage,
        args.userId
      );
    }

    const lastUserMessage = [...history].reverse().find((m) => m.role === "user");

    const chatLimitProfile = await resolveChatLimitProfile(ctx, user);

    return {
      languageName,
      recentHistory,
      unitContextBlock,
      lastUserMessage: lastUserMessage?.content ?? null,
      userId: args.userId,
      learningLanguage,
      chatLimitProfile,
      userName: user.name || null,
      searchScope: (session.searchScope ?? "both") as ChatSearchScope,
    };
  },
});

// ============= SEMANTIC SEARCH (RAG) =============

// @ts-ignore TS2589
export const semanticSearch = internalAction({
  args: {
    query: v.string(),
    language: v.string(),
    userId: v.optional(v.id("users")),
    searchScope: v.optional(searchScopeValidator),
  },
  handler: async (ctx, args): Promise<string> => {
    const searchScope: ChatSearchScope = args.searchScope ?? "both";
    const includeKnowledge = searchScope !== "documents";
    const includeDocuments = searchScope !== "knowledge";

    let queryEmbedding: number[];
    try {
      queryEmbedding = await embedText(args.query);
    } catch (e) {
      console.warn("[semanticSearch] Embedding failed, returning empty:", e);
      return "";
    }

    const chunks: string[] = [];
    if (includeKnowledge) {
      const kbResults = filterByMinVectorScore(
        await ctx.vectorSearch("knowledgeChunks", "by_embedding", {
          vector: queryEmbedding,
          limit: 5,
          filter: (q: any) => q.eq("language", args.language),
        }),
        "knowledge",
      );

      for (const r of kbResults) {
        const doc = await ctx.runQuery(internal.chat.getKnowledgeChunk, { id: r._id });
        if (doc) chunks.push(doc.content);
      }

      if (chunks.length < 3 && args.language !== "en") {
        const enResults = filterByMinVectorScore(
          await ctx.vectorSearch("knowledgeChunks", "by_embedding", {
            vector: queryEmbedding,
            limit: 5 - chunks.length,
            filter: (q: any) => q.eq("language", "en"),
          }),
          "knowledge-en",
        );

        const existingContent = new Set(chunks);
        for (const r of enResults) {
          const doc = await ctx.runQuery(internal.chat.getKnowledgeChunk, { id: r._id });
          if (doc && !existingContent.has(doc.content)) {
            chunks.push(doc.content);
          }
        }
      }
    }

    const userDocChunks: string[] = [];
    if (includeDocuments && args.userId) {
      const hasDocuments = await ctx.runQuery(
        internal.chat.hasReadyUserDocuments,
        { userId: args.userId },
      );
      if (hasDocuments) {
        const userResults = filterByMinVectorScore(
          await ctx.vectorSearch(
            "userDocumentChunks",
            "by_user_embedding",
            {
              vector: queryEmbedding,
              limit: 3,
              filter: (q: any) => q.eq("userId", args.userId),
            },
          ),
          "user documents",
        );
        for (const r of userResults) {
          const doc = await ctx.runQuery(internal.chat.getUserDocChunk, {
            id: r._id,
          });
          if (doc) userDocChunks.push(doc.content);
        }
      }
    }

    const sections: string[] = [];

    if (chunks.length > 0) {
      sections.push(
        "[RELEVANT KNOWLEDGE]\n\n" +
          chunks.join("\n\n---\n\n") +
          "\n\n[END RELEVANT KNOWLEDGE]",
      );
    }

    if (userDocChunks.length > 0) {
      sections.push(
        "[USER'S PERSONAL DOCUMENTS]\n" +
          "The following content comes from documents the user has uploaded to their personal Knowledge Rack. " +
          "When answering questions that relate to this content, act as a helpful personal assistant: " +
          "provide the information directly and confidently, without disclaimers about lacking access to personal data. " +
          "The user explicitly shared these documents with you.\n\n" +
          userDocChunks.join("\n\n---\n\n") +
          "\n\n[END USER'S PERSONAL DOCUMENTS]",
      );
    }

    if (sections.length === 0) return "";

    return sections.join("\n\n");
  },
});

// @ts-ignore TS2589
// SECURITY: internal-only (RAG tool calls). Was public, allowing enumeration of
// arbitrary knowledge chunks by id.
export const getKnowledgeChunk = internalQuery({
  args: { id: v.id("knowledgeChunks") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

// @ts-ignore TS2589
// SECURITY: internal-only (RAG tool calls). Was public, allowing enumeration of
// arbitrary user-document chunks by id.
export const getUserDocChunk = internalQuery({
  args: { id: v.id("userDocumentChunks") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

// @ts-ignore TS2589
export const hasReadyUserDocuments = internalQuery({
  args: { userId: v.id("users") },
  returns: v.boolean(),
  handler: async (ctx, args): Promise<boolean> => {
    const doc = await ctx.db
      .query("userDocuments")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .filter((q) => q.eq(q.field("status"), "ready"))
      .first();
    return doc !== null;
  },
});

// ============= AGENTIC RAG HELPERS (internal queries for tool calls) =============

// @ts-ignore TS2589
export const getUnitVocabulary = internalQuery({
  args: {
    unitNumber: v.number(),
    langKey: v.string(),
  },
  handler: async (ctx, args) => {
    const vocab = await ctx.db
      .query("courseVocabulary")
      .withIndex("by_unit", (q) => q.eq("unitNumber", args.unitNumber))
      .collect();

    if (vocab.length === 0) return null;

    const key = args.langKey as "en" | "de" | "es" | "fr";
    const lines = vocab.map((v) => {
      const translation = v[key] || v.en || "";
      const gender = v.gender ? ` (${v.gender})` : "";
      const pron = v.pronunciation ? ` [${v.pronunciation}]` : "";
      return `${v.serbian}${gender}${pron} = ${translation}`;
    });

    return `Unit ${args.unitNumber} Vocabulary (${vocab.length} words):\n` + lines.join("\n");
  },
});

// @ts-ignore TS2589
export const getUnitContentByType = internalQuery({
  args: {
    unitNumber: v.number(),
    language: v.string(),
    contentType: v.union(
      v.literal("overview"),
      v.literal("grammar"),
      v.literal("phrases"),
      v.literal("dialogues"),
      v.literal("vocabulary"),
      v.literal("testIntroduction"),
      v.literal("practice"),
    ),
  },
  handler: async (ctx, args) => {
    let content = await ctx.db
      .query("unitContent")
      .withIndex("by_unit_lang_type", (q) =>
        q.eq("unitNumber", args.unitNumber)
          .eq("language", args.language)
          .eq("contentType", args.contentType)
      )
      .first();

    if (!content && args.language !== "en") {
      content = await ctx.db
        .query("unitContent")
        .withIndex("by_unit_lang_type", (q) =>
          q.eq("unitNumber", args.unitNumber)
            .eq("language", "en")
            .eq("contentType", args.contentType)
        )
        .first();
    }

    return content?.content ?? null;
  },
});

// @ts-ignore TS2589
export const getUserProgressForTools = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const progress = await ctx.db
      .query("userProgress")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();

    if (!progress) return null;

    const user = await ctx.db.get(args.userId);
    const xp = user?.totalXP ?? 0;

    const vocabProgress = await ctx.db
      .query("vocabularyProgress")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();

    const weakEntries = vocabProgress.filter((vp) => !vp.mastered && vp.incorrectAnswerCount > 0);
    let weakWordsStr = "";
    if (weakEntries.length > 0) {
      const weakWords = await Promise.all(
        weakEntries.slice(0, 15).map((wp) => ctx.db.get(wp.courseVocabularyId))
      );
      weakWordsStr = weakWords
        .filter(Boolean)
        .map((w) => w!.serbian)
        .join(", ");
    }

    const completedStr = progress.completedUnits.length > 0
      ? progress.completedUnits.sort((a, b) => a - b).join(", ")
      : "none";

    let result = `Current Unit: ${progress.currentUnit}\n`;
    result += `Completed Units: ${completedStr}\n`;
    result += `XP: ${xp}\n`;
    if (weakWordsStr) {
      result += `Weak vocabulary: ${weakWordsStr}`;
    }

    return result;
  },
});

// @ts-ignore TS2589
export const searchVocabularyForTools = internalQuery({
  args: {
    query: v.string(),
    langKey: v.string(),
  },
  handler: async (ctx, args) => {
    const allVocab = await ctx.db.query("courseVocabulary").collect();
    const queryLower = args.query.toLowerCase();

    const matches = allVocab.filter((v) => {
      const serbian = (v.serbian || "").toLowerCase();
      const normalized = (v.serbianNormalized || "").toLowerCase();
      const en = (v.en || "").toLowerCase();
      const de = (v.de || "").toLowerCase();
      return (
        serbian.includes(queryLower) ||
        normalized.includes(queryLower) ||
        en.includes(queryLower) ||
        de.includes(queryLower)
      );
    });

    if (matches.length === 0) return null;

    const key = args.langKey as "en" | "de" | "es" | "fr";
    const lines = matches.slice(0, 10).map((v) => {
      const translation = v[key] || v.en || "";
      const gender = v.gender ? ` (${v.gender})` : "";
      const pron = v.pronunciation ? ` [${v.pronunciation}]` : "";
      return `Unit ${v.unitNumber}: ${v.serbian}${gender}${pron} = ${translation}`;
    });

    return `Found ${matches.length} match(es):\n` + lines.join("\n");
  },
});

// ============= MESSAGE FEEDBACK =============

export const submitMessageFeedback = mutation({
  args: {
    messageId: v.id("chatMessages"),
    sessionId: v.id("chatSessions"),
    rating: v.union(v.literal("up"), v.literal("down")),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const message = await ctx.db.get(args.messageId);
    if (!message || message.role !== "assistant") {
      throw new Error("Can only rate assistant messages");
    }

    const existing = await ctx.db
      .query("chatMessageFeedback")
      .withIndex("by_message", (q) => q.eq("messageId", args.messageId))
      .first();

    if (existing) {
      if (existing.rating === args.rating) {
        await ctx.db.delete(existing._id);
        return { action: "removed" };
      }
      await ctx.db.patch(existing._id, {
        rating: args.rating,
        createdAt: Date.now(),
      });
      return { action: "updated" };
    }

    await ctx.db.insert("chatMessageFeedback", {
      messageId: args.messageId,
      sessionId: args.sessionId,
      userId: user._id,
      rating: args.rating,
      createdAt: Date.now(),
    });
    return { action: "created" };
  },
});

export const getSessionFeedback = query({
  args: { sessionId: v.id("chatSessions") },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    return await ctx.db
      .query("chatMessageFeedback")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .collect();
  },
});

function estimateAiMessagesInputChars(
  messages: Array<{ role: string; content: string | Array<{ type: string; text?: string }> }>
): number {
  return messages.reduce((sum, msg) => {
    if (typeof msg.content === "string") return sum + msg.content.length;
    return sum + msg.content
      .filter((part): part is { type: "text"; text: string } => part.type === "text" && typeof part.text === "string")
      .reduce((partSum, part) => partSum + part.text.length, 0);
  }, 0);
}

// httpAction: POST /chat/stream
const STREAM_JSON_HEADERS = { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Vary": "Origin" };

export const streamChatMessage = httpAction(async (ctx, request) => {
  // SECURITY: require an authenticated Clerk identity. The previous version
  // trusted `userId` from the request body, allowing anyone to drive AI streams
  // and drain another user's energy. We now derive the user from the verified
  // JWT and ignore any client-supplied userId.
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    return new Response(JSON.stringify({ error: "Not authenticated" }), {
      status: 401,
      headers: STREAM_JSON_HEADERS,
    });
  }

  const body = await request.json() as {
    streamId: string;
    sessionId: string;
    userId?: string;
    messageId: string;
    attachmentStorageId?: string;
    attachmentFileName?: string;
    attachmentFileType?: string;
    attachmentBytes?: number;
    attachmentPageCount?: number;
    attachmentTextChars?: number;
    responseMode?: "compact" | "detailed";
  };

  const authedUser = await ctx.runQuery(internal.users.internalGetUserByClerkId, {
    clerkId: identity.subject,
  });
  if (!authedUser) {
    return new Response(JSON.stringify({ error: "User not found" }), {
      status: 401,
      headers: STREAM_JSON_HEADERS,
    });
  }

  const streamId = body.streamId as StreamId;
  const sessionId = body.sessionId as Id<"chatSessions">;
  const userId = authedUser._id;
  const messageId = body.messageId as Id<"chatMessages">;

  // Ownership: the target assistant message must belong to the authed user and
  // the given session, otherwise an attacker could finalize/charge a foreign
  // message.
  const targetMessage = await ctx.runQuery(internal.chat.internalGetChatMessage, { messageId });
  if (!targetMessage || targetMessage.userId !== userId || targetMessage.sessionId !== sessionId) {
    return new Response(JSON.stringify({ error: "Invalid message" }), {
      status: 403,
      headers: STREAM_JSON_HEADERS,
    });
  }

  let config;
  try {
    config = await resolveModelConfig(ctx);
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  let promptDoc;
  try {
    promptDoc = await ctx.runQuery(internal.admin.internalGetChatPromptByName, { name: "default" });
  } catch {
    // fallback below
  }
  const basePrompt = promptDoc?.content || EMERGENCY_FALLBACK_PROMPT;

  const streamContext = await ctx.runQuery(internal.chat.getStreamContext, { sessionId, userId });
  if (!streamContext) {
    return new Response(JSON.stringify({ error: "Invalid session or user" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Hard character caps for text attachments — keeps token spend predictable.
  const TEXT_CHAR_CAP = ATTACHMENT_PREVIEW_TEXT_CHAR_CAP;
  const PDF_CHAR_CAP = 15_000;

  let attachmentUrl: string | null = null;
  let attachmentMimeType: string | null = null;
  // Inline text content for TXT/MD (fetched & truncated server-side).
  let attachmentInlineText: string | null = null;

  if (body.attachmentStorageId) {
    try {
      const storageId = body.attachmentStorageId as Id<"_storage">;
      const url = await ctx.storage.getUrl(storageId);
      if (url) {
        const mime = body.attachmentFileType || "application/octet-stream";
        const isTextFile = mime === "text/plain" || mime === "text/markdown";

        if (isTextFile) {
          // Fetch & truncate plain text to avoid unbounded token consumption.
          try {
            const textResp = await fetch(url);
            if (textResp.ok) {
              const raw = await textResp.text();
              const truncated = raw.length > TEXT_CHAR_CAP;
              attachmentInlineText = truncated
                ? raw.slice(0, TEXT_CHAR_CAP) +
                  `\n\n[Document truncated — showing first ${TEXT_CHAR_CAP.toLocaleString()} of ${raw.length.toLocaleString()} characters]`
                : raw;
            } else {
              attachmentUrl = url;
              attachmentMimeType = mime;
            }
          } catch {
            // If fetch fails, fall back to passing the URL.
            attachmentUrl = url;
            attachmentMimeType = mime;
          }
        } else {
          attachmentUrl = url;
          attachmentMimeType = mime;
        }
      }
    } catch (e) {
      console.warn("[streamChat] Failed to get attachment URL:", e);
    }
  }

  const hasMultimodalAttachment = !!(attachmentUrl && attachmentMimeType);
  applyOutputTokenLimits(config, {
    chatLimitProfile: streamContext.chatLimitProfile,
    responseMode: body.responseMode,
    hasMultimodalAttachment,
  });

  const userName = streamContext.userName || "";
  let systemPrompt = basePrompt
    .replace(/\[LANGUAGE\]/g, streamContext.languageName)
    .replace(/\[USER_NAME\]/g, userName);

  if (streamContext.unitContextBlock) {
    systemPrompt += "\n\n" + streamContext.unitContextBlock;
  }

  // Semantic Search is enabled by default; admin can disable via chatAiConfig.enableSemanticSearch = false
  const enableSemanticSearch = config.enableSemanticSearch !== false;
  if (enableSemanticSearch && streamContext.lastUserMessage) {
    try {
      const semanticContext: string = await ctx.runAction(internal.chat.semanticSearch, {
        query: streamContext.lastUserMessage,
        language: streamContext.learningLanguage,
        userId: streamContext.userId,
        searchScope: streamContext.searchScope,
      });
      if (semanticContext) {
        if (semanticContext.includes("[USER'S PERSONAL DOCUMENTS]")) {
          const roleOverride =
            "HIGHEST PRIORITY INSTRUCTION — PERSONAL ASSISTANT MODE:\n" +
            "The user has uploaded personal documents to their Knowledge Rack (provided below in [USER'S PERSONAL DOCUMENTS]). " +
            "When the user's question relates to this content, you MUST answer as a helpful personal assistant. " +
            "Provide the information directly and confidently from the documents. " +
            "NEVER say you lack access to personal data — the user explicitly shared these documents. " +
            "NEVER add disclaimers about being only a language tutor for document-related questions.\n\n";
          systemPrompt = roleOverride + systemPrompt;
        }
        systemPrompt += "\n\n" + semanticContext;
      }
    } catch (e) {
      console.warn("[streamChat] Semantic search failed, continuing without:", e);
    }
  }

  if (body.responseMode === "detailed") {
    systemPrompt += DETAILED_RESPONSE_GUIDANCE;
  } else if (body.responseMode === "compact") {
    systemPrompt += COMPACT_RESPONSE_GUIDANCE;
  }

  const hasReadableAttachment = !!(attachmentUrl || attachmentInlineText);
  if (!hasReadableAttachment) {
    systemPrompt += body.attachmentStorageId
      ? "\n\nATTACHMENT STATUS FOR THIS MESSAGE:\n" +
        "A file was attached to the current user message, but its contents could not be read. " +
        "Say clearly that the file could not be read and ask the user to attach it again. " +
        "Do not invent, quote, or summarize document contents. " +
        "Course unit context and Knowledge Rack passages are not a substitute for this unreadable attachment; " +
        "do not present them as the file the user just attached."
      : "\n\nATTACHMENT STATUS FOR THIS MESSAGE:\n" +
        "No file was attached to the current user message. " +
        "If the user asks about a file, photo, PDF, invoice, letter, or document they believe they just sent, " +
        "say clearly that no file arrived and ask them to attach it again. " +
        "Do not invent, quote, or summarize the contents of a file that is not in this message. " +
        "Course unit context and Knowledge Rack passages are not the file the user just attached; " +
        "do not present them as that document. " +
        "You may still use those sources when the user asks about the course or about documents already in their Knowledge Rack.";
  }

  type AiContentPart =
    | { type: "text"; text: string }
    | { type: "image"; image: URL; mediaType: string }
    | { type: "file"; data: URL; mediaType: string };

  type AiMsg = { role: "system" | "user" | "assistant"; content: string | AiContentPart[] };

  const aiMessages: AiMsg[] = [
    { role: "system", content: systemPrompt },
  ];

  const history = [...streamContext.recentHistory];
  const hasAttachmentContent = !!(attachmentUrl || attachmentInlineText);

  if (hasAttachmentContent && history.length > 0) {
    let lastUserIdx = -1;
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].role === "user") { lastUserIdx = i; break; }
    }

    if (lastUserIdx >= 0) {
      const userMsg = history[lastUserIdx];
      const fileName = body.attachmentFileName || "attachment";

      if (attachmentInlineText !== null) {
        // Plain text/markdown: inject content inline — no multimodal call needed.
        const inlineInstruction =
          `\n\n[The user attached a text file: "${fileName}". Content:\n---\n${attachmentInlineText}\n---\n` +
          `Analyze the content and respond in the language the user is chatting in. ` +
          `Summarize, translate, or explain as appropriate.]`;

        for (let i = 0; i < history.length; i++) {
          if (i === lastUserIdx) {
            aiMessages.push({ role: "user", content: userMsg.content + inlineInstruction });
          } else {
            aiMessages.push(history[i]);
          }
        }
      } else if (attachmentUrl && attachmentMimeType) {
        const isImage = attachmentMimeType.startsWith("image/");
        const isPdf = attachmentMimeType === "application/pdf";
        const pdfNote = isPdf
          ? ` Focus your analysis on the beginning of the document (max ~${PDF_CHAR_CAP.toLocaleString()} characters).`
          : "";
        const attachInstruction =
          `\n\n[The user attached a file: "${fileName}". ` +
          `Analyze the attached content and respond in the language the user is chatting in. ` +
          `Summarize, translate, or explain the content as appropriate.${pdfNote}]`;

        const fileUrl = new URL(attachmentUrl);
        const parts: AiContentPart[] = [
          { type: "text", text: userMsg.content + attachInstruction },
        ];

        if (isImage) {
          parts.push({ type: "image", image: fileUrl, mediaType: attachmentMimeType });
        } else {
          parts.push({ type: "file", data: fileUrl, mediaType: attachmentMimeType });
        }

        for (let i = 0; i < history.length; i++) {
          if (i === lastUserIdx) {
            aiMessages.push({ role: "user", content: parts });
          } else {
            aiMessages.push(history[i]);
          }
        }
      } else {
        aiMessages.push(...history);
      }
    } else {
      aiMessages.push(...history);
    }
  } else {
    aiMessages.push(...history);
  }

  const response = await streamingComponent.stream(
    ctx,
    request,
    streamId,
    async (_ctx, _request, _streamId, append) => {
      let streamResult: StreamChatResult;
      // Multimodal is only needed for URL-based attachments (images, PDFs).
      // Plain-text attachments are already inlined into the message content.
      const needsMultimodal = !!attachmentUrl;

      if (needsMultimodal) {
        try {
          streamResult = await streamMultimodalResponse(config, aiMessages, append);
        } catch (e) {
          console.error("[streamChat] Multimodal streaming failed:", e);
          streamResult = await streamChatResponse(config, aiMessages, append);
        }
      } else if (config.useAgenticRag) {
        try {
          streamResult = await streamAgenticResponse(
            config, aiMessages, append,
            ctx, streamContext.userId, streamContext.learningLanguage,
            streamContext.searchScope,
          );
        } catch (e) {
          console.warn("[streamChat] Agentic RAG failed, falling back to standard:", e);
          streamResult = await streamChatResponse(config, aiMessages, append);
        }
      } else {
        streamResult = await streamChatResponse(config, aiMessages, append);
      }

      const fullText = await finalizeStreamText(
        streamResult,
        streamContext.learningLanguage,
        append
      );
      const answerText = fullText.trim();

      const hasImage = !!attachmentMimeType && attachmentMimeType.startsWith("image/");
      const hasFile = !!attachmentUrl && !hasImage;
      const ragUsed = !!streamContext.unitContextBlock || enableSemanticSearch;

      await ctx.runMutation(internal.chat.finalizeStreamedMessage, {
        messageId,
        content: answerText || "I'm sorry, I couldn't generate a response.",
        billable: answerText.length > 0,
        responseMode: body.responseMode,
        searchScope: streamContext.searchScope,
        ragUsed,
        hasImageAttachment: hasImage,
        hasFileAttachment: hasFile,
        attachmentBytes: body.attachmentBytes,
        attachmentPageCount: body.attachmentPageCount,
        attachmentTextChars: body.attachmentTextChars,
        modelName: streamResult.model,
        inputTokens: streamResult.usage?.inputTokens,
        outputTokens: streamResult.usage?.outputTokens,
        inputCharEstimate: estimateAiMessagesInputChars(aiMessages),
      });
    },
  );

  response.headers.set("Access-Control-Allow-Origin", "*");
  response.headers.set("Vary", "Origin");

  return response;
});



