import { v } from "convex/values";
import { assertLearnerAccountActive, assertAdminSecret } from "./authz";
import { levelFromXp } from "./gamification";
import { mutation, query, internalQuery, internalMutation, action, QueryCtx, MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { VOCABULARY } from "../shared/data/vocabulary/words";
import { upsertDailyActivityByUserId } from "./units";
import { requireSuperadminAction, callAiText } from "./contentStudio/_shared";
import {
  catalogFromGeminiList,
  catalogFromOpenAiList,
  geminiNextPageToken,
  sortChatCatalog,
  type ChatCatalogEntry,
} from "./ai/chatModelCatalog";
import { getModelPricing, getVerifiedModelPricing, MODEL_PRICING } from "./ai/modelPricing";
import {
  deleteAllDocumentFoldersForUser,
  deleteAllUserDocumentsForUser,
  deleteMessageAttachmentBlobs,
} from "./lib/storageHelpers";

// Helper to get the current user and verify admin
async function getAdminUser(ctx: QueryCtx | MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;

  const user = await ctx.db
    .query("users")
    .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
    .first();

  if (!user || (user.role !== "admin" && user.role !== "superadmin")) {
    return null;
  }

  return user;
}

/** Remove lazy-created beta subscription rows so beta UI/access cannot linger. */
async function deleteBetaSubscriptionsForUser(
  ctx: MutationCtx,
  userId: Id<"users">
) {
  const subscriptions = await ctx.db
    .query("userSubscriptions")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect();

  for (const sub of subscriptions) {
    if (sub.planType === "beta") {
      await ctx.db.delete(sub._id);
    }
  }
}

export const getChatPrompt = query({
  args: {
    name: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const admin = await getAdminUser(ctx);
    if (!admin) {
        console.log("getChatPrompt: Unauthorized");
        throw new Error("Unauthorized");
    }

    const name = args.name || "default";
    console.log(`getChatPrompt: Querying for name="${name}"`);
    const prompt = await ctx.db
      .query("chatPrompts")
      .withIndex("by_name", (q) => q.eq("name", name))
      .first();

    console.log(`getChatPrompt: Result found: ${!!prompt}`);
    return prompt || null;
  },
});

export const getAllChatPrompts = query({
  handler: async (ctx) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");

    return await ctx.db.query("chatPrompts").collect();
  },
});

// Internal Query to fetch prompt by name without requiring user identity (for server-side actions).
// NOTE: Do not expose this to clients directly. Use only via `internal.admin.*`.
export const internalGetChatPromptByName = internalQuery({
  args: {
    name: v.string(),
  },
  handler: async (ctx, args) => {
    const prompt = await ctx.db
      .query("chatPrompts")
      .withIndex("by_name", (q) => q.eq("name", args.name))
      .first();
    return prompt || null;
  },
});

// ============= CHAT AI CONFIG =============

// Internal Query: fetch chatAiConfig without requiring user identity (used by streamChatMessage httpAction)
export const internalGetChatAiConfig = internalQuery({
  args: {},
  handler: async (ctx) => {
    const configs = await ctx.db.query("chatAiConfig").collect();
    if (configs.length === 0) return null;
    const c = configs[0];
    return {
      primaryProvider: c.primaryProvider,
      primaryModel: c.primaryModel,
      fallbackProvider: c.fallbackProvider,
      fallbackModel: c.fallbackModel,
      maxTokens: c.maxTokens,
      temperature: c.temperature,
      useAgenticRag: c.useAgenticRag,
      enableSemanticSearch: c.enableSemanticSearch,
    };
  },
});

export const getChatAiConfig = query({
  args: {},
  handler: async (ctx) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");
    const configs = await ctx.db.query("chatAiConfig").collect();
    return configs[0] ?? null;
  },
});

function assertPricedChatModel(provider: string, model: string): void {
  if (provider !== "google" && provider !== "openai") {
    throw new Error(`Unsupported chat provider "${provider}".`);
  }
  if (!getVerifiedModelPricing(model, provider)) {
    throw new Error(
      `Model "${model}" cannot be used for chat: it has no verified price for ${provider}. Add it to MODEL_PRICING before selecting it.`
    );
  }
}

export const updateChatAiConfig = mutation({
  args: {
    primaryProvider: v.string(),
    primaryModel: v.string(),
    fallbackProvider: v.optional(v.string()),
    fallbackModel: v.optional(v.string()),
    maxTokens: v.number(),
    temperature: v.optional(v.float64()),
    useAgenticRag: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");

    assertPricedChatModel(args.primaryProvider, args.primaryModel);

    const fallbackProvider = args.fallbackProvider?.trim() || undefined;
    const fallbackModel = args.fallbackModel?.trim() || undefined;
    if ((fallbackProvider === undefined) !== (fallbackModel === undefined)) {
      throw new Error("Fallback provider and fallback model must be set together.");
    }
    if (fallbackProvider && fallbackModel) {
      if (fallbackProvider === args.primaryProvider) {
        throw new Error("Fallback provider must differ from the primary provider.");
      }
      assertPricedChatModel(fallbackProvider, fallbackModel);
    }

    const existing = await ctx.db.query("chatAiConfig").collect();
    const payload = {
      primaryProvider: args.primaryProvider,
      primaryModel: args.primaryModel,
      fallbackProvider,
      fallbackModel,
      maxTokens: args.maxTokens,
      temperature: args.temperature,
      useAgenticRag: args.useAgenticRag,
      updatedBy: admin._id as Id<"users">,
      updatedAt: Date.now(),
    };

    if (existing.length > 0) {
      await ctx.db.patch(existing[0]._id, payload);
      return { updated: true };
    }
    await ctx.db.insert("chatAiConfig", payload);
    return { created: true };
  },
});

const chatCatalogEntryValidator = v.object({
  provider: v.union(v.literal("google"), v.literal("openai")),
  id: v.string(),
  displayName: v.string(),
  selectable: v.boolean(),
  thinkingAlwaysOn: v.boolean(),
  pricingSourceUrl: v.string(),
  inputUsdPer1M: v.union(v.number(), v.null()),
  outputUsdPer1M: v.union(v.number(), v.null()),
});

async function fetchGeminiChatModels(apiKey: string): Promise<ChatCatalogEntry[]> {
  const collected: ChatCatalogEntry[] = [];
  let pageToken: string | null = null;
  for (let page = 0; page < 20; page++) {
    const url = new URL("https://generativelanguage.googleapis.com/v1beta/models");
    url.searchParams.set("pageSize", "1000");
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    const response = await fetch(url, {
      headers: { "x-goog-api-key": apiKey },
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Gemini models.list failed (${response.status}): ${detail.slice(0, 300)}`);
    }
    const body: unknown = await response.json();
    collected.push(...catalogFromGeminiList(body));
    pageToken = geminiNextPageToken(body);
    if (!pageToken) break;
  }
  return sortChatCatalog(collected);
}

async function fetchOpenAiChatModels(apiKey: string): Promise<ChatCatalogEntry[]> {
  const response = await fetch("https://api.openai.com/v1/models", {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`OpenAI models list failed (${response.status}): ${detail.slice(0, 300)}`);
  }
  const body: unknown = await response.json();
  return catalogFromOpenAiList(body);
}

/** Live Gemini and OpenAI chat models, marked selectable only when priced. */
export const listChatModels = action({
  args: {},
  returns: v.object({
    models: v.array(chatCatalogEntryValidator),
    googleError: v.union(v.string(), v.null()),
    openaiError: v.union(v.string(), v.null()),
  }),
  handler: async (ctx) => {
    await requireSuperadminAction(ctx);

    let googleModels: ChatCatalogEntry[] = [];
    let openaiModels: ChatCatalogEntry[] = [];
    let googleError: string | null = null;
    let openaiError: string | null = null;

    const geminiKey = process.env.GEMINI_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;

    if (!geminiKey) {
      googleError = "GEMINI_API_KEY is not set in the Convex environment.";
    } else {
      try {
        googleModels = await fetchGeminiChatModels(geminiKey);
      } catch (error) {
        googleError = error instanceof Error ? error.message : "Gemini model list failed.";
      }
    }

    if (!openaiKey) {
      openaiError = "OPENAI_API_KEY is not set in the Convex environment.";
    } else {
      try {
        openaiModels = await fetchOpenAiChatModels(openaiKey);
      } catch (error) {
        openaiError = error instanceof Error ? error.message : "OpenAI model list failed.";
      }
    }

    return {
      models: sortChatCatalog([...googleModels, ...openaiModels]),
      googleError,
      openaiError,
    };
  },
});

// ============= CHAT FEEDBACK ANALYTICS =============

export const getChatFeedbackStats = query({
  args: {},
  handler: async (ctx) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");

    const allFeedback = await ctx.db.query("chatMessageFeedback").collect();

    const totalUp = allFeedback.filter((f) => f.rating === "up").length;
    const totalDown = allFeedback.filter((f) => f.rating === "down").length;
    const total = allFeedback.length;
    const satisfactionRate = total > 0 ? Math.round((totalUp / total) * 100) : null;

    const now = Date.now();
    const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
    const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;

    const last7 = allFeedback.filter((f) => f.createdAt >= sevenDaysAgo);
    const last30 = allFeedback.filter((f) => f.createdAt >= thirtyDaysAgo);

    const last7Up = last7.filter((f) => f.rating === "up").length;
    const last30Up = last30.filter((f) => f.rating === "up").length;

    const uniqueUsers = new Set(allFeedback.map((f) => f.userId)).size;

    return {
      total,
      totalUp,
      totalDown,
      satisfactionRate,
      last7Days: {
        total: last7.length,
        up: last7Up,
        down: last7.length - last7Up,
        rate: last7.length > 0 ? Math.round((last7Up / last7.length) * 100) : null,
      },
      last30Days: {
        total: last30.length,
        up: last30Up,
        down: last30.length - last30Up,
        rate: last30.length > 0 ? Math.round((last30Up / last30.length) * 100) : null,
      },
      uniqueUsers,
    };
  },
});

export const getChatFeedbackDetails = query({
  args: {
    limit: v.optional(v.number()),
    ratingFilter: v.optional(v.union(v.literal("up"), v.literal("down"))),
  },
  handler: async (ctx, args) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");

    let allFeedback = await ctx.db.query("chatMessageFeedback").collect();

    if (args.ratingFilter) {
      allFeedback = allFeedback.filter((f) => f.rating === args.ratingFilter);
    }

    allFeedback.sort((a, b) => b.createdAt - a.createdAt);

    const limited = allFeedback.slice(0, args.limit ?? 100);

    const enriched = await Promise.all(
      limited.map(async (f) => {
        const message = await ctx.db.get(f.messageId);
        const user = await ctx.db.get(f.userId);
        return {
          _id: f._id,
          rating: f.rating,
          createdAt: f.createdAt,
          messageContent: message?.content?.slice(0, 200) ?? "[deleted]",
          userName: user?.name ?? user?.email ?? "Unknown",
          sessionId: f.sessionId,
        };
      })
    );

    return enriched;
  },
});

// ============= CHAT USAGE & COST ANALYTICS =============

/**
 * Estimate cost in cents from character length (~4 chars = 1 token).
 * Rates come from MODEL_PRICING for the current primary chat model.
 * Messages do not store which model produced them, so this is not the Energy ledger.
 */
function estimateCostCents(
  inputChars: number,
  outputChars: number,
  pricing: { inputUsdPer1M: number; outputUsdPer1M: number }
): number {
  const inputTokens = inputChars / 4;
  const outputTokens = outputChars / 4;
  const usd =
    (inputTokens * pricing.inputUsdPer1M + outputTokens * pricing.outputUsdPer1M) /
    1_000_000;
  return usd * 100;
}

function startOfDayUtcAdmin(nowMs: number): number {
  const d = new Date(nowMs);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export const getChatUsageStats = query({
  args: { nowMs: v.number() },
  handler: async (ctx, args) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");

    const aiConfig = await ctx.db.query("chatAiConfig").order("desc").first();
    const estimateModelName = aiConfig?.primaryModel ?? "gemini-2.5-flash";
    const estimatePricing = getModelPricing(estimateModelName);
    const estimatePricingVerified = Object.prototype.hasOwnProperty.call(
      MODEL_PRICING,
      estimateModelName
    );

    const now = args.nowMs;
    const todayStart = startOfDayUtcAdmin(now);
    const weekStart = now - 7 * 24 * 60 * 60 * 1000;
    const monthStart = now - 30 * 24 * 60 * 60 * 1000;

    // Collect all messages (both roles needed for cost estimation)
    const allMessages = await ctx.db.query("chatMessages").collect();

    const todayMsgs = allMessages.filter((m) => m._creationTime >= todayStart);
    const weekMsgs = allMessages.filter((m) => m._creationTime >= weekStart);
    const monthMsgs = allMessages.filter((m) => m._creationTime >= monthStart);

    // Only user messages count as "requests" (each triggers one AI call)
    const todayRequests = todayMsgs.filter((m) => m.role === "user").length;
    const weekRequests = weekMsgs.filter((m) => m.role === "user").length;
    const monthRequests = monthMsgs.filter((m) => m.role === "user").length;

    // Cost estimation: user msgs = input, assistant msgs = output
    const calcCost = (msgs: typeof allMessages) => {
      const inputChars = msgs.filter((m) => m.role === "user").reduce((s, m) => s + m.content.length, 0);
      const outputChars = msgs.filter((m) => m.role === "assistant").reduce((s, m) => s + m.content.length, 0);
      return estimateCostCents(inputChars, outputChars, estimatePricing);
    };

    const todayCostCents = calcCost(todayMsgs);
    const weekCostCents = calcCost(weekMsgs);
    const monthCostCents = calcCost(monthMsgs);

    // Extrapolated monthly cost based on last 7-day average
    const dailyAvgCost = weekCostCents / 7;
    const estimatedMonthlyCostCents = dailyAvgCost * 30;

    // Active users today / this week
    const activeUsersToday = new Set(todayMsgs.filter((m) => m.role === "user").map((m) => m.userId)).size;
    const activeUsersWeek = new Set(weekMsgs.filter((m) => m.role === "user").map((m) => m.userId)).size;

    // Avg messages per active user today
    const avgMsgsPerUserToday = activeUsersToday > 0 ? todayRequests / activeUsersToday : 0;

    // Per-user breakdown: aggregate today + total
    const userTodayMap = new Map<string, { todayCount: number; totalCount: number; lastActive: number }>();
    for (const m of allMessages) {
      if (m.role !== "user") continue;
      const uid = m.userId as string;
      const entry = userTodayMap.get(uid) ?? { todayCount: 0, totalCount: 0, lastActive: 0 };
      entry.totalCount++;
      if (m._creationTime >= todayStart) entry.todayCount++;
      if (m._creationTime > entry.lastActive) entry.lastActive = m._creationTime;
      userTodayMap.set(uid, entry);
    }

    // Enrich top-10 users by total count
    const sorted = [...userTodayMap.entries()]
      .sort((a, b) => b[1].totalCount - a[1].totalCount)
      .slice(0, 10);

    const topUsers = await Promise.all(
      sorted.map(async ([uid, stats]) => {
        const user = await ctx.db.get(uid as Id<"users">);
        // Estimate per-user cost from their messages
        const userMsgs = allMessages.filter((m) => m.userId === uid);
        const userCost = calcCost(userMsgs);
        return {
          userId: uid,
          name: user?.name ?? user?.email ?? "Unknown",
          todayCount: stats.todayCount,
          totalCount: stats.totalCount,
          lastActive: stats.lastActive,
          estimatedCostCents: userCost,
        };
      })
    );

    // Daily trend: messages per day for the last 30 days
    const dailyTrend: Array<{ dateMs: number; requests: number }> = [];
    for (let i = 29; i >= 0; i--) {
      const dayStart = startOfDayUtcAdmin(now - i * 24 * 60 * 60 * 1000);
      const dayEnd = dayStart + 24 * 60 * 60 * 1000;
      const dayCount = allMessages.filter(
        (m) => m.role === "user" && m._creationTime >= dayStart && m._creationTime < dayEnd
      ).length;
      dailyTrend.push({ dateMs: dayStart, requests: dayCount });
    }

    return {
      today: { requests: todayRequests, costCents: todayCostCents, activeUsers: activeUsersToday },
      week: { requests: weekRequests, costCents: weekCostCents, activeUsers: activeUsersWeek },
      month: { requests: monthRequests, costCents: monthCostCents },
      estimatedMonthlyCostCents,
      avgMsgsPerUserToday,
      costEstimate: {
        modelName: estimateModelName,
        displayName: estimatePricing.displayName,
        pricingVerified: estimatePricingVerified,
      },
      topUsers,
      dailyTrend,
    };
  },
});

export const internalUpdateChatPrompt = internalMutation({
  args: {
    name: v.string(),
    content: v.string(),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("chatPrompts")
      .withIndex("by_name", (q) => q.eq("name", args.name))
      .first();

    const payload = {
      name: args.name,
      content: args.content,
      description: args.description,
      updatedAt: Date.now(),
    };

    await ctx.db.insert("chatPromptHistory", payload);

    if (existing) {
      await ctx.db.patch(existing._id, payload);
      return { updated: true, name: args.name };
    } else {
      await ctx.db.insert("chatPrompts", payload);
      return { created: true, name: args.name };
    }
  },
});

// Get 24-hour registration and activity stats (admin only)
export const get24hStats = query({
  args: {
    since: v.number(),
  },
  handler: async (ctx, args) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");

    const users = await ctx.db.query("users").collect();

    const registrationsLast24h = users.filter(u => u._creationTime > args.since).length;
    const activeUsersLast24h = users.filter(u => u.lastActiveDate && u.lastActiveDate > args.since).length;

    return {
      registrationsLast24h,
      activeUsersLast24h,
      totalUsers: users.length,
    };
  },
});

// Get a single user by ID with progress and subscription (admin only)
export const getUserById = query({
  args: {
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");

    const user = await ctx.db.get(args.userId);
    if (!user) return null;

    const progress = await ctx.db
      .query("userProgress")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();

    const allSubscriptions = await ctx.db
      .query("userSubscriptions")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();

    const activeSubscription = allSubscriptions.find(s => s.status === "active") || null;

    const planNames: Record<string, string> = {
      intensive: "Intensive",
      balanced: "Balanced",
      standard: "Standard",
      relaxed: "Relaxed",
    };

    // Resolve avatar storage URL
    let avatarUrl: string | null = null;
    if (user.publicAvatarStorageId) {
      avatarUrl = await ctx.storage.getUrl(user.publicAvatarStorageId) ?? null;
    } else if (user.publicAvatarUrl) {
      avatarUrl = user.publicAvatarUrl;
    }

    // Resolve newsletter/community updates status
    let newsletterStatus: { subscribed: boolean; pending: boolean } = { subscribed: false, pending: false };
    if (user.email) {
      const contact = await ctx.db
        .query("newsletterContacts")
        // @ts-ignore TS2589 – Convex schema depth limit
        .withIndex("by_email", (q: any) => q.eq("email", user.email!))
        .first();
      if (contact) {
        const pending =
          contact.subscribed !== true &&
          contact.optInPurpose === "waitlist_updates" &&
          typeof contact.optInToken === "string" &&
          contact.optInToken.length > 0;
        newsletterStatus = {
          subscribed: contact.subscribed === true,
          pending,
        };
      }
    }

    let resolvedSubscription: any = activeSubscription
      ? { ...activeSubscription, planName: planNames[activeSubscription.planType] || activeSubscription.planType }
      : null;

    if (!resolvedSubscription && user.featureTierOverride) {
      const tierToQuota: Record<string, string> = {
        course_ai_pro: "full",
        course_ai: "basic",
        standalone: "buddy",
        course: "course",
        full: "full",
        basic: "basic",
        buddy: "buddy",
      };
      const quotaKey = tierToQuota[user.featureTierOverride] ?? "full";
      // @ts-ignore TS2589 – Convex schema depth limit
      const cfg = await ctx.db.query("platformConfig").first();
      const quotaMap: Record<string, number> = {
        full: cfg?.energyQuotaFull ?? 750,
        basic: cfg?.energyQuotaBasic ?? 250,
        buddy: cfg?.energyQuotaBuddy ?? 600,
        course: 0,
      };
      resolvedSubscription = {
        planType: user.featureTierOverride,
        planName: `Override: ${user.featureTierOverride}`,
        status: "active",
        virtual: true,
        energyQuotaMonthly: quotaMap[quotaKey] ?? 0,
        energyUsedThisPeriod: 0,
        energyTopUpBalance: 0,
        energyPeriodResetAt: null,
      };
    }

    return {
      ...user,
      avatarUrl,
      newsletterStatus,
      progress: progress || null,
      subscription: resolvedSubscription,
    };
  },
});

// Get all users (admin only) - batch-read to avoid N+1
export const getAllUsers = query({
  handler: async (ctx) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");

    const users = await ctx.db.query("users").collect();
    const allProgress = await ctx.db.query("userProgress").collect();
    const allSubscriptions = await ctx.db.query("userSubscriptions").collect();

    const progressByUser = new Map(allProgress.map(p => [p.userId.toString(), p]));
    const activeSubByUser = new Map<string, typeof allSubscriptions[number]>();
    for (const sub of allSubscriptions) {
      if (sub.status === "active") {
        activeSubByUser.set(sub.userId.toString(), sub);
      }
    }

    const planNames: Record<string, string> = {
      intensive: "Intensive",
      balanced: "Balanced",
      standard: "Standard",
      relaxed: "Relaxed",
    };

    return Promise.all(users.map(async (user) => {
      const progress = progressByUser.get(user._id.toString()) || null;
      const subscription = activeSubByUser.get(user._id.toString()) || null;

      let avatarUrl: string | null = null;
      if (user.publicAvatarStorageId) {
        avatarUrl = await ctx.storage.getUrl(user.publicAvatarStorageId) ?? null;
      } else if (user.publicAvatarUrl) {
        avatarUrl = user.publicAvatarUrl;
      }

      return {
        ...user,
        avatarUrl,
        progress,
        subscription: subscription
          ? { ...subscription, planName: planNames[subscription.planType] || subscription.planType }
          : null,
      };
    }));
  },
});

// Get all user progress (admin only) - batch-read to avoid N+1
export const getAllProgress = query({
  handler: async (ctx) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");

    const allProgress = await ctx.db.query("userProgress").collect();
    const allUsers = await ctx.db.query("users").collect();
    const allSubscriptions = await ctx.db.query("userSubscriptions").collect();

    const usersById = new Map(allUsers.map(u => [u._id.toString(), u]));
    const activeSubByUser = new Map<string, typeof allSubscriptions[number]>();
    for (const sub of allSubscriptions) {
      if (sub.status === "active") {
        activeSubByUser.set(sub.userId.toString(), sub);
      }
    }

    return allProgress.map(progress => {
      const user = usersById.get(progress.userId.toString());
      const subscription = activeSubByUser.get(progress.userId.toString());
      return {
        ...progress,
        userName: user?.name || user?.email || "Unknown",
        userEmail: user?.email || "",
        planDurationMonths: subscription?.planDurationMonths ?? null,
      };
    });
  },
});

// Get statistics (admin only)
export const getStatistics = query({
  handler: async (ctx) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");

    const allUsers = await ctx.db.query("users").collect();
    const allProgress = await ctx.db.query("userProgress").collect();
    const allSubscriptions = await ctx.db.query("userSubscriptions").collect();
    const allFeedback = await ctx.db.query("feedbackSubmissions").collect();

    const activeUsers = allUsers.filter(u => u.isActive).length;
    const betaTesters = allUsers.filter(u => u.isBetaTester).length;
    const totalProgress = allProgress.length;
    const activeSubscriptions = allSubscriptions.filter(s => s.status === "active").length;
    const pendingFeedback = allFeedback.filter(f => f.status === "new").length;

    // Calculate average progress
    const totalCompletedUnits = allProgress.reduce((sum, p) => sum + (p.completedUnits?.length || 0), 0);
    const avgCompletedUnits = totalProgress > 0 ? totalCompletedUnits / totalProgress : 0;

    return {
      totalUsers: allUsers.length,
      activeUsers,
      betaTesters,
      totalProgress,
      activeSubscriptions,
      pendingFeedback,
      avgCompletedUnits: Math.round(avgCompletedUnits * 10) / 10,
    };
  },
});

// Update user role (admin only)
export const updateUserRole = mutation({
  args: {
    userId: v.id("users"),
    role: v.union(v.literal("superadmin"), v.literal("admin"), v.literal("student")),
  },
  handler: async (ctx, args) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");

    // SECURITY: privilege escalation guard. Role management (granting/removing
    // admin or superadmin) is restricted to superadmins. A regular admin could
    // previously promote any user (including themselves via another account) to
    // admin. This matches the UI, which only exposes role changes to superadmins.
    if (admin.role !== "superadmin") {
      throw new Error("Only superadmin can change user roles");
    }

    await ctx.db.patch(args.userId, {
      role: args.role,
    });
  },
});

// Toggle user active status (admin only)
export const toggleUserStatus = mutation({
  args: {
    userId: v.id("users"),
    isActive: v.boolean(),
  },
  handler: async (ctx, args) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");

    await ctx.db.patch(args.userId, {
      isActive: args.isActive,
    });
  },
});

// Update user learning language (internal only, for migration scripts)
export const updateUser = internalMutation({
  args: {
    userId: v.id("users"),
    learningLanguage: v.optional(v.union(
      v.literal("en"),
      v.literal("de"),
      v.literal("es"),
      v.literal("fr")
    )),
  },
  handler: async (ctx, args) => {
    const updateData: any = {};
    
    if (args.learningLanguage !== undefined) {
      updateData.learningLanguage = args.learningLanguage;
    }
    
    if (Object.keys(updateData).length > 0) {
      await ctx.db.patch(args.userId, updateData);
    }
  },
});

// Toggle beta tester status (admin only)
export const toggleBetaTester = mutation({
  args: {
    userId: v.id("users"),
    isBetaTester: v.boolean(),
  },
  handler: async (ctx, args) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");

    await ctx.db.patch(args.userId, {
      isBetaTester: args.isBetaTester,
    });

    if (!args.isBetaTester) {
      await deleteBetaSubscriptionsForUser(ctx, args.userId);
    }
  },
});

/** Mark or clear a user on the newsletter test whitelist (admin only). */
export const setNewsletterWhitelist = mutation({
  args: {
    userId: v.id("users"),
    newsletterWhitelist: v.boolean(),
  },
  handler: async (ctx, args) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");

    const target = await ctx.db.get(args.userId);
    if (!target) throw new Error("User not found");
    if (args.newsletterWhitelist && !target.email?.trim()) {
      throw new Error("This user has no email address and cannot be added to the newsletter whitelist.");
    }

    await ctx.db.patch(args.userId, { newsletterWhitelist: args.newsletterWhitelist });
  },
});

// Set or clear a user's feature-tier override (superadmin only).
// `featureTier: null` clears the override (user falls back to subscription /
// beta resolution). Used to test the 4-package gating and for support/comps.
// Accepts both new canonical tier IDs and legacy aliases (buddy/basic/full)
// for backward compatibility; convex/featureAccess.ts normalizes on read.
export const setFeatureTierOverride = mutation({
  args: {
    userId: v.id("users"),
    featureTier: v.union(
      // New canonical IDs
      v.literal("course"),
      v.literal("standalone"),
      v.literal("course_ai"),
      v.literal("course_ai_pro"),
      // Legacy aliases (still accepted, normalized at read-time)
      v.literal("buddy"),
      v.literal("basic"),
      v.literal("full"),
      v.null()
    ),
  },
  handler: async (ctx, args) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");
    if (admin.role !== "superadmin") {
      throw new Error("Only superadmin can set a feature-tier override");
    }

    const userPatch: {
      featureTierOverride?: "course" | "standalone" | "course_ai" | "course_ai_pro" | "buddy" | "basic" | "full";
      isBetaTester?: boolean;
    } = {
      featureTierOverride: args.featureTier ?? undefined,
    };

    if (args.featureTier !== null) {
      userPatch.isBetaTester = false;
    }

    await ctx.db.patch(args.userId, userPatch);

    if (args.featureTier !== null) {
      await deleteBetaSubscriptionsForUser(ctx, args.userId);
    }
  },
});

// ============================================================================
// USER DELETION — CENTRAL FLOW
// ============================================================================
// The deletion is split across three functions that all share the same
// cascade logic. `fetch()` to the Clerk API is forbidden inside mutations, so
// the public admin endpoint is an `action` that orchestrates:
//
//   1) internalQuery `_requireAdminForUserDelete`   – auth + look up target
//   2) fetch DELETE https://api.clerk.com/v1/users  – remove from Clerk
//   3) internalMutation `_deleteUserCascade`        – wipe Convex rows
//
// The webhook path (`user.deleted` from Clerk) and the self-service flow
// reuse `_deleteUserCascade` so there is only one place that knows how to
// tear down user data.
// ============================================================================

// Internal auth/lookup for the admin delete action. Returns the target user's
// Clerk ID and a few labels for logging. The action cannot call ctx.db/auth
// itself, so this helper is used via ctx.runQuery().
export const _requireAdminForUserDelete = internalQuery({
  args: {
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");

    if (args.userId === admin._id) {
      throw new Error("Cannot delete your own account");
    }

    const target = await ctx.db.get(args.userId);
    if (!target) throw new Error("User not found");

    return {
      adminId: admin._id,
      userId: target._id,
      clerkId: target.clerkId ?? null,
      email: target.email ?? null,
      name: target.name ?? null,
    };
  },
});

// Idempotent cascade delete. Safe to call from:
//   - admin action (after Clerk delete succeeded)
//   - Clerk webhook `user.deleted`
//   - self-service action
// If the user row is already gone, returns { alreadyGone: true }.
export const _deleteUserCascade = internalMutation({
  args: {
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.userId);
    if (!user) {
      return {
        alreadyGone: true as const,
        deleted: {} as Record<string, number>,
        totalRows: 0,
      };
    }

    const counts: Record<string, number> = {};

    const bump = (table: string, n: number) => {
      counts[table] = (counts[table] ?? 0) + n;
    };

    // ---- Core user domain ----
    const userProgress = await ctx.db
      .query("userProgress")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    for (const row of userProgress) await ctx.db.delete(row._id);
    bump("userProgress", userProgress.length);

    const userSubscriptions = await ctx.db
      .query("userSubscriptions")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    for (const row of userSubscriptions) await ctx.db.delete(row._id);
    bump("userSubscriptions", userSubscriptions.length);

    const subscriptionHistory = await ctx.db
      .query("subscriptionHistory")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    for (const row of subscriptionHistory) await ctx.db.delete(row._id);
    bump("subscriptionHistory", subscriptionHistory.length);

    // ---- Progress & gamification ----
    const exerciseQuestionProgress = await ctx.db
      .query("exerciseQuestionProgress")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    for (const row of exerciseQuestionProgress) await ctx.db.delete(row._id);
    bump("exerciseQuestionProgress", exerciseQuestionProgress.length);

    const questionProgress = await ctx.db
      .query("questionProgress")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    for (const row of questionProgress) await ctx.db.delete(row._id);
    bump("questionProgress", questionProgress.length);

    const exerciseResults = await ctx.db
      .query("exerciseResults")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    for (const row of exerciseResults) await ctx.db.delete(row._id);
    bump("exerciseResults", exerciseResults.length);

    const exerciseCompletions = await ctx.db
      .query("exerciseCompletions")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    for (const row of exerciseCompletions) await ctx.db.delete(row._id);
    bump("exerciseCompletions", exerciseCompletions.length);

    const userBadges = await ctx.db
      .query("userBadges")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    for (const row of userBadges) await ctx.db.delete(row._id);
    bump("userBadges", userBadges.length);

    // dailyActivity has composite `by_user_date` index; filter by userId.
    const dailyActivity = await ctx.db
      .query("dailyActivity")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId))
      .collect();
    for (const row of dailyActivity) await ctx.db.delete(row._id);
    bump("dailyActivity", dailyActivity.length);

    // ---- Vocabulary ----
    const vocabularyProgress = await ctx.db
      .query("vocabularyProgress")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    for (const row of vocabularyProgress) await ctx.db.delete(row._id);
    bump("vocabularyProgress", vocabularyProgress.length);

    const quizProgress = await ctx.db
      .query("quizProgress")
      .withIndex("by_user_unit", (q) => q.eq("userId", args.userId))
      .collect();
    for (const row of quizProgress) await ctx.db.delete(row._id);
    bump("quizProgress", quizProgress.length);

    // ---- Feedback (submissions + all child rows, regardless of author) ----
    const feedbackSubmissions = await ctx.db
      .query("feedbackSubmissions")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();

    let feedbackMessagesCount = 0;
    let feedbackCommentsCount = 0;
    let feedbackStatusHistoryCount = 0;
    for (const sub of feedbackSubmissions) {
      const msgs = await ctx.db
        .query("feedbackMessages")
        .withIndex("by_feedback", (q) => q.eq("feedbackId", sub._id))
        .collect();
      for (const m of msgs) await ctx.db.delete(m._id);
      feedbackMessagesCount += msgs.length;

      const comments = await ctx.db
        .query("feedbackComments")
        .withIndex("by_feedback", (q) => q.eq("feedbackId", sub._id))
        .collect();
      for (const c of comments) await ctx.db.delete(c._id);
      feedbackCommentsCount += comments.length;

      const history = await ctx.db
        .query("feedbackStatusHistory")
        .withIndex("by_feedback", (q) => q.eq("feedbackId", sub._id))
        .collect();
      for (const h of history) await ctx.db.delete(h._id);
      feedbackStatusHistoryCount += history.length;

      await ctx.db.delete(sub._id);
    }
    bump("feedbackSubmissions", feedbackSubmissions.length);
    bump("feedbackMessages", feedbackMessagesCount);
    bump("feedbackComments", feedbackCommentsCount);
    bump("feedbackStatusHistory", feedbackStatusHistoryCount);

    // Stand-alone feedbackComments authored by this user on OTHER users'
    // submissions (no by_user index exists, so filter scan is acceptable here
    // since the table stays small relative to progress tables).
    const orphanComments = await ctx.db
      .query("feedbackComments")
      .filter((q) => q.eq(q.field("userId"), args.userId))
      .collect();
    for (const row of orphanComments) await ctx.db.delete(row._id);
    bump("feedbackCommentsOrphan", orphanComments.length);

    // ---- Wishlist (items the user created + all dependent upvotes) ----
    const wishlistItems = await ctx.db
      .query("wishlistItems")
      .withIndex("by_user_createdAt", (q) => q.eq("createdBy", args.userId))
      .collect();

    let wishlistUpvotesFromItemsCount = 0;
    for (const item of wishlistItems) {
      const upvotes = await ctx.db
        .query("wishlistUpvotes")
        .withIndex("by_item", (q) => q.eq("wishlistItemId", item._id))
        .collect();
      for (const uv of upvotes) await ctx.db.delete(uv._id);
      wishlistUpvotesFromItemsCount += upvotes.length;
      await ctx.db.delete(item._id);
    }
    bump("wishlistItems", wishlistItems.length);
    bump("wishlistUpvotes", wishlistUpvotesFromItemsCount);

    // Upvotes the user gave to OTHER items.
    const wishlistUpvotesByUser = await ctx.db
      .query("wishlistUpvotes")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    for (const row of wishlistUpvotesByUser) await ctx.db.delete(row._id);
    bump("wishlistUpvotes", wishlistUpvotesByUser.length);

    // ---- Chat ----
    const chatMessageFeedback = await ctx.db
      .query("chatMessageFeedback")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    for (const row of chatMessageFeedback) await ctx.db.delete(row._id);
    bump("chatMessageFeedback", chatMessageFeedback.length);

    const chatFolders = await ctx.db
      .query("chatFolders")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    for (const folder of chatFolders) await ctx.db.delete(folder._id);
    bump("chatFolders", chatFolders.length);

    const chatSessions = await ctx.db
      .query("chatSessions")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();

    let chatMessagesCount = 0;
    let chatStorageBlobsDeleted = 0;
    for (const session of chatSessions) {
      const messages = await ctx.db
        .query("chatMessages")
        .withIndex("by_session", (q) => q.eq("sessionId", session._id))
        .collect();
      chatStorageBlobsDeleted += await deleteMessageAttachmentBlobs(ctx, messages);
      for (const m of messages) await ctx.db.delete(m._id);
      chatMessagesCount += messages.length;
      await ctx.db.delete(session._id);
    }
    bump("chatSessions", chatSessions.length);
    bump("chatMessages", chatMessagesCount);
    bump("_storageChatAttachments", chatStorageBlobsDeleted);

    const docCleanup = await deleteAllUserDocumentsForUser(ctx, args.userId);
    bump("userDocuments", docCleanup.documents);
    bump("userDocumentChunks", docCleanup.chunks);
    bump("_storageUserDocuments", docCleanup.blobs);

    const documentFoldersDeleted = await deleteAllDocumentFoldersForUser(ctx, args.userId);
    bump("documentFolders", documentFoldersDeleted);

    // ---- AI Energy (top-up purchases + ledger) ----
    // @ts-ignore TS2589 – Convex schema depth limit (50 tables)
    const energyPurchases = await ctx.db
      .query("energyPurchases")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    for (const row of energyPurchases) await ctx.db.delete(row._id);
    bump("energyPurchases", energyPurchases.length);

    // @ts-ignore TS2589 – Convex schema depth limit (50 tables)
    const energyLedger = await ctx.db
      .query("energyLedger")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    for (const row of energyLedger) await ctx.db.delete(row._id);
    bump("energyLedger", energyLedger.length);

    // ---- Finally, the user row itself ----
    await ctx.db.delete(args.userId);
    bump("users", 1);

    const totalRows = Object.values(counts).reduce((a, b) => a + b, 0);

    console.log("[Delete User] Cascade complete", {
      userId: args.userId,
      email: user.email ?? null,
      totalRows,
      counts,
    });

    return {
      alreadyGone: false as const,
      deleted: counts,
      totalRows,
    };
  },
});

// Look up a Convex user by their Clerk ID. Used by the Clerk `user.deleted`
// webhook to find which Convex row to cascade-delete.
export const _findUserIdByClerkId = internalQuery({
  args: {
    clerkId: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", args.clerkId))
      .first();
    return user ? { userId: user._id, email: user.email ?? null } : null;
  },
});

// Public admin endpoint. Runs in the action runtime so we can call the Clerk
// REST API. All DB work is delegated to internal queries/mutations.
export const deleteUser = action({
  args: {
    userId: v.id("users"),
    /**
     * The admin must type the target user's full email address before the
     * deletion is allowed. Validated server-side as well as client-side.
     */
    confirmationEmail: v.string(),
    // When true, proceed with Convex deletion even if the Clerk API call
    // fails (e.g. to clean up orphaned records). Default false.
    forceIfClerkFails: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<{
    success: boolean;
    clerkDeletionStatus:
      | "success"
      | "already_gone"
      | "no_clerk_id"
      | "no_api_key"
      | "failed"
      | "error"
      | "skipped_by_force_flag";
    clerkErrorMessage: string;
    convexDeletionStatus: "success" | "skipped" | "already_gone";
    deleted: Record<string, number>;
    totalRows: number;
    warning?: string;
  }> => {
    const target = await ctx.runQuery(
      internal.admin._requireAdminForUserDelete,
      { userId: args.userId }
    );

    // Server-side guard: confirmation email must match the target account.
    // This is a second line of defence – the UI enforces the same check –
    // but without it an admin could call the action directly (e.g. via the
    // Convex dashboard or browser console) and bypass the safeguard.
    const expectedEmail = (target.email ?? "").trim().toLowerCase();
    const providedEmail = args.confirmationEmail.trim().toLowerCase();
    if (!expectedEmail || expectedEmail !== providedEmail) {
      throw new Error(
        "Email confirmation does not match the target account. Deletion aborted."
      );
    }

    console.log(
      `[Delete User] Admin ${target.adminId} deleting user: ${target.email || target.name || target.userId}`
    );

    let clerkDeletionStatus:
      | "success"
      | "already_gone"
      | "no_clerk_id"
      | "no_api_key"
      | "failed"
      | "error"
      | "skipped_by_force_flag" = "no_clerk_id";
    let clerkErrorMessage = "";

    if (target.clerkId) {
      const clerkSecretKey = process.env.CLERK_SECRET_KEY;
      if (!clerkSecretKey) {
        clerkDeletionStatus = "no_api_key";
        clerkErrorMessage = "CLERK_SECRET_KEY not set";
        console.warn(
          "[Delete User] CLERK_SECRET_KEY missing - Clerk user will survive"
        );
      } else {
        try {
          const resp = await fetch(
            `https://api.clerk.com/v1/users/${target.clerkId}`,
            {
              method: "DELETE",
              headers: {
                Authorization: `Bearer ${clerkSecretKey}`,
                "Content-Type": "application/json",
              },
            }
          );
          if (resp.ok) {
            clerkDeletionStatus = "success";
            console.log(
              `[Delete User] Clerk delete OK for ${target.clerkId}`
            );
          } else if (resp.status === 404) {
            clerkDeletionStatus = "already_gone";
            console.log(
              `[Delete User] Clerk user ${target.clerkId} already gone (404)`
            );
          } else {
            const body = await resp.text().catch(() => "<read_failed>");
            clerkDeletionStatus = "failed";
            clerkErrorMessage = `Clerk API ${resp.status}: ${body}`;
            console.error(
              `[Delete User] Clerk delete failed (${resp.status})`,
              body
            );
          }
        } catch (error) {
          clerkDeletionStatus = "error";
          clerkErrorMessage =
            error instanceof Error ? error.message : String(error);
          console.error("[Delete User] Clerk API threw", error);
        }
      }
    }

    const clerkOk =
      clerkDeletionStatus === "success" ||
      clerkDeletionStatus === "already_gone" ||
      clerkDeletionStatus === "no_clerk_id";

    if (!clerkOk && !args.forceIfClerkFails) {
      return {
        success: false,
        clerkDeletionStatus,
        clerkErrorMessage,
        convexDeletionStatus: "skipped",
        deleted: {},
        totalRows: 0,
        warning:
          "Clerk deletion failed. Convex data kept intact to avoid a zombie record. Re-run with forceIfClerkFails=true to override.",
      };
    }

    const cascade = await ctx.runMutation(
      internal.admin._deleteUserCascade,
      { userId: args.userId }
    );

    return {
      success: true,
      clerkDeletionStatus,
      clerkErrorMessage,
      convexDeletionStatus: cascade.alreadyGone ? "already_gone" : "success",
      deleted: cascade.deleted,
      totalRows: cascade.totalRows,
      warning:
        clerkDeletionStatus === "no_api_key"
          ? "CLERK_SECRET_KEY was not set - user still exists in Clerk and can sign in."
          : clerkDeletionStatus === "failed" ||
              clerkDeletionStatus === "error"
            ? "Clerk deletion failed but Convex data was removed (forceIfClerkFails)."
            : undefined,
    };
  },
});

// Reset user progress (admin only)
export const resetUserProgress = mutation({
  args: {
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");

    const progress = await ctx.db
      .query("userProgress")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();

    if (progress) {
      await ctx.db.patch(progress._id, {
        currentUnit: 1,
        completedUnits: [],
      });
    } else {
      // Create initial progress if it doesn't exist
      await ctx.db.insert("userProgress", {
        userId: args.userId,
        currentUnit: 1,
        completedUnits: [],
        learningDuration: 12,
        uiLanguage: "en",
      });
    }
  },
});

// Reset gamification system for a user (admin only)
// Resets all XP, level, streak, badges, and progress data
export const resetGamificationSystem = mutation({
  args: {
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");

    const user = await ctx.db.get(args.userId);
    if (!user) {
      throw new Error("User not found");
    }

    console.log(`[Reset Gamification] Starting reset for user: ${user.email || user.name || args.userId}`);

    // 1. Reset user gamification fields
    await ctx.db.patch(args.userId, {
      totalXP: 0,
      level: 1,
      currentStreak: 0,
      longestStreak: 0,
      lastActiveDate: undefined,
    });
    console.log(`[Reset Gamification] ✅ Reset user XP, level, and streak`);

    // 2. Delete all user badges
    const badges = await ctx.db
      .query("userBadges")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    
    for (const badge of badges) {
      await ctx.db.delete(badge._id);
    }
    console.log(`[Reset Gamification] ✅ Deleted ${badges.length} badges`);

    // 3. Delete all vocabulary progress
    const vocabProgress = await ctx.db
      .query("vocabularyProgress")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    
    for (const progress of vocabProgress) {
      await ctx.db.delete(progress._id);
    }
    console.log(`[Reset Gamification] ✅ Deleted ${vocabProgress.length} vocabulary progress entries`);

    // 4. Delete all exercise question progress
    const exerciseQuestionProgress = await ctx.db
      .query("exerciseQuestionProgress")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    
    for (const progress of exerciseQuestionProgress) {
      await ctx.db.delete(progress._id);
    }
    console.log(`[Reset Gamification] ✅ Deleted ${exerciseQuestionProgress.length} exercise question progress entries`);

    // 5. Delete all question progress (interactive tests)
    const questionProgress = await ctx.db
      .query("questionProgress")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    
    for (const progress of questionProgress) {
      await ctx.db.delete(progress._id);
    }
    console.log(`[Reset Gamification] ✅ Deleted ${questionProgress.length} question progress entries`);

    // Optional: Delete exercise completions (commented out - uncomment if needed)
    // const exerciseCompletions = await ctx.db
    //   .query("exerciseCompletions")
    //   .withIndex("by_user", (q) => q.eq("userId", args.userId))
    //   .collect();
    // 
    // for (const completion of exerciseCompletions) {
    //   await ctx.db.delete(completion._id);
    // }
    // console.log(`[Reset Gamification] ✅ Deleted ${exerciseCompletions.length} exercise completions`);

    // Optional: Delete quiz progress (commented out - uncomment if needed)
    // const quizProgress = await ctx.db
    //   .query("quizProgress")
    //   .withIndex("by_user_unit", (q) => q.eq("userId", args.userId))
    //   .collect();
    // 
    // for (const progress of quizProgress) {
    //   await ctx.db.delete(progress._id);
    // }
    // console.log(`[Reset Gamification] ✅ Deleted ${quizProgress.length} quiz progress entries`);

    console.log(`[Reset Gamification] ✅ Gamification system reset complete for user: ${user.email || user.name || args.userId}`);

    return {
      success: true,
      badgesDeleted: badges.length,
      vocabProgressDeleted: vocabProgress.length,
      exerciseQuestionProgressDeleted: exerciseQuestionProgress.length,
      questionProgressDeleted: questionProgress.length,
    };
  },
});

// Reset all users to English (superadmin only) - BETA rollback
export const resetAllUsersToEnglish = mutation({
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");

    const currentUser = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .first();

    if (!currentUser || currentUser.role !== "superadmin") {
      throw new Error("Only superadmins can reset user languages");
    }

    const allUsers = await ctx.db.query("users").collect();
    let count = 0;

    for (const user of allUsers) {
      if (user.learningLanguage !== 'en') {
        await ctx.db.patch(user._id, { learningLanguage: 'en' });
        count++;
      }
    }

    return { count, total: allUsers.length };
  },
});

// Upsert chat prompt (admin/superadmin)
export const updateChatPrompt = mutation({
  args: {
    name: v.optional(v.string()),
    content: v.string(),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");

    let name = args.name || "default";
    
    const existing = await ctx.db
      .query("chatPrompts")
      .withIndex("by_name", (q) => q.eq("name", name))
      .first();

    const payload = {
      name,
      content: args.content,
      description: args.description,
      updatedBy: admin._id as Id<"users">,
      updatedAt: Date.now(),
    };

    // Append to history
    await ctx.db.insert("chatPromptHistory", payload);

    if (existing) {
      await ctx.db.patch(existing._id, payload);
      return { updated: true, created: false, name };
    } else {
      await ctx.db.insert("chatPrompts", payload);
      return { updated: false, created: true, name };
    }
  },
});

// Alias for backward compatibility
export const setChatPrompt = updateChatPrompt;

// Chat prompt history (latest first, limited) with user info
export const getChatPromptHistory = query({
  args: {
    name: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const admin = await getAdminUser(ctx);
    if (!admin) {
        console.log("getChatPromptHistory: Unauthorized");
        throw new Error("Unauthorized");
    }

    const name = args.name || "default";
    console.log(`getChatPromptHistory: Querying for name="${name}"`);
    const limit = args.limit && args.limit > 0 ? Math.min(args.limit, 50) : 20;
    const history = await ctx.db
      .query("chatPromptHistory")
      .withIndex("by_name_updatedAt", (q) => q.eq("name", name))
      .order("desc")
      .take(limit);
    console.log(`getChatPromptHistory: Found ${history.length} entries`);
    
    // Enrich with user info
    const enrichedHistory = await Promise.all(
      history.map(async (entry) => {
        let userName = "Unknown";
        if (entry.updatedBy) {
          const user = await ctx.db.get(entry.updatedBy);
          userName = user?.name || user?.email || "Unknown";
        }
        return {
          ...entry,
          updatedByName: userName,
        };
      })
    );
    
    return enrichedHistory;
  },
});

// Restore a specific version from history (superadmin only)
export const restoreChatPromptVersion = mutation({
  args: {
    historyId: v.id("chatPromptHistory"),
  },
  handler: async (ctx, args) => {
    const admin = await getAdminUser(ctx);
    if (!admin || admin.role !== "superadmin") {
      throw new Error("Unauthorized: Superadmin access required");
    }

    // Get the history entry
    const historyEntry = await ctx.db.get(args.historyId);
    if (!historyEntry) {
      throw new Error("History entry not found");
    }

    // Get the current prompt
    const existing = await ctx.db
      .query("chatPrompts")
      .withIndex("by_name", (q) => q.eq("name", historyEntry.name))
      .first();

    const payload = {
      name: historyEntry.name,
      content: historyEntry.content,
      description: `Restored from version: ${new Date(historyEntry.updatedAt).toLocaleString()}`,
      updatedBy: admin._id as Id<"users">,
      updatedAt: Date.now(),
    };

    // Save to history
    await ctx.db.insert("chatPromptHistory", payload);

    // Update or create current prompt
    if (existing) {
      await ctx.db.patch(existing._id, payload);
    } else {
      await ctx.db.insert("chatPrompts", payload);
    }

    return { success: true };
  },
});

// Delete a specific version from history (superadmin only)
export const deleteChatPromptVersion = mutation({
  args: {
    historyId: v.id("chatPromptHistory"),
  },
  handler: async (ctx, args) => {
    const admin = await getAdminUser(ctx);
    if (!admin || admin.role !== "superadmin") {
      throw new Error("Unauthorized: Superadmin access required");
    }

    const historyEntry = await ctx.db.get(args.historyId);
    if (!historyEntry) {
      throw new Error("History entry not found");
    }

    await ctx.db.delete(args.historyId);
    return { success: true };
  },
});

// Seed initial chat prompt (for migrations, requires ADMIN_SECRET)
export const seedChatPrompt = mutation({
  args: {
    name: v.string(),
    content: v.string(),
    description: v.optional(v.string()),
    adminSecret: v.string(),
  },
  handler: async (ctx, args) => {
    assertAdminSecret(args.adminSecret);

    const name = args.name;
    const existing = await ctx.db
      .query("chatPrompts")
      .withIndex("by_name", (q) => q.eq("name", name))
      .first();

    const payload = {
      name,
      content: args.content,
      description: args.description,
      updatedBy: undefined, // No user for migration
      updatedAt: Date.now(),
    };

    // Add to history
    await ctx.db.insert("chatPromptHistory", payload);

    if (existing) {
      await ctx.db.patch(existing._id, payload);
      return { updated: true, created: false, message: "Prompt updated successfully" };
    } else {
      await ctx.db.insert("chatPrompts", payload);
      return { updated: false, created: true, message: "Prompt created successfully" };
    }
  },
});

// Helper to get the current user (non-admin)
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

export const auditLearningIntegrity = query({
  args: {},
  returns: v.object({
    unitsWithoutModule: v.array(
      v.object({
        unitNumber: v.number(),
        language: v.string(),
        releaseStatus: v.optional(v.string()),
      }),
    ),
    orphanQuestionProgressCount: v.number(),
  }),
  handler: async (ctx) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");

    const metas = await ctx.db.query("unitMetadata").collect();
    const unitsWithoutModule = metas
      .filter((m) => m.isOffline !== true && m.releaseStatus !== "offline" && !m.moduleMetadataId)
      .map((m) => ({
        unitNumber: m.unitNumber,
        language: m.language,
        releaseStatus: m.releaseStatus,
      }))
      .sort((a, b) => a.unitNumber - b.unitNumber || a.language.localeCompare(b.language));

    const tests = await ctx.db.query("unitInteractiveTests").collect();
    const activeQuestionIds = new Set(
      tests
        .filter((t) => t.isActive !== false && t.releaseStatus !== "preview" && t.releaseStatus !== "offline")
        .map((t) => t.questionId),
    );
    const questionProgress = await ctx.db.query("questionProgress").collect();
    const orphanQuestionProgressCount = questionProgress.filter((row) => !activeQuestionIds.has(row.questionId)).length;

    return { unitsWithoutModule, orphanQuestionProgressCount };
  },
});

export const simulateUnitProgress = mutation({
  args: {
    automationKey: v.string(),
    userId: v.id("users"),
    unitNumber: v.number(),
    targetStatus: v.union(v.literal("completed"), v.literal("mastered")),
    simulatedQuestionCount: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const automationSecret = process.env.BOT_AUTOMATION_KEY;
    if (!automationSecret) {
      throw new Error("Automation key not configured on server");
    }
    if (args.automationKey !== automationSecret) {
      throw new Error("Invalid automation key");
    }

    const user = await ctx.db.get(args.userId);
    if (!user) {
      throw new Error("User not found");
    }

    const unitNumber = Math.max(1, args.unitNumber);
    const now = Date.now();
    const vocabTargetCount = args.targetStatus === "mastered" ? 3 : 1;
    const vocabWords = VOCABULARY.filter((word) => word.unit === unitNumber);
    let vocabProcessed = 0;

    const exerciseIds: string[] = [];
    const xpPerExercise = 16;
    let exercisesProcessed = 0;

    for (const exerciseId of exerciseIds) {
      const completion = await ctx.db
        .query("exerciseCompletions")
        .withIndex("by_user_exercise", (q) =>
          q.eq("userId", args.userId).eq("exerciseId", exerciseId).eq("unitNumber", unitNumber)
        )
        .first();

      const completionPayload = {
        userId: args.userId as Id<"users">,
        unitNumber,
        exerciseId,
        score: 10,
        totalQuestions: 10,
        xpEarned: xpPerExercise,
      };

      if (completion) {
        await ctx.db.patch(completion._id, completionPayload);
      } else {
        await ctx.db.insert("exerciseCompletions", completionPayload);
      }
      exercisesProcessed++;
    }

    if (args.targetStatus === "mastered") {
      const questionCount =
        args.simulatedQuestionCount && args.simulatedQuestionCount > 0
          ? Math.min(args.simulatedQuestionCount, 20)
          : 8;
      for (const exerciseId of exerciseIds) {
        for (let i = 1; i <= questionCount; i++) {
          const questionId = `${exerciseId}-simulated-q${i}`;
          const progressEntry = await ctx.db
            .query("exerciseQuestionProgress")
            .withIndex("by_user_question", (q) =>
              q.eq("userId", args.userId).eq("exerciseId", exerciseId).eq("questionId", questionId)
            )
            .first();

          const questionPayload = {
            userId: args.userId as Id<"users">,
            exerciseId,
            questionId,
            unitNumber,
            correctAnswerCount: 3,
            incorrectAnswerCount: 0,
            mastered: true,
            lastAnsweredAt: now,
            lastReviewedAt: now,
          };

          if (progressEntry) {
            await ctx.db.patch(progressEntry._id, questionPayload);
          } else {
            await ctx.db.insert("exerciseQuestionProgress", questionPayload);
          }
        }
      }
    }

    const progress = await ctx.db
      .query("userProgress")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();

    const completedUnits = progress?.completedUnits || [];
    const nextCompleted = completedUnits.includes(unitNumber)
      ? completedUnits
      : [...completedUnits, unitNumber].sort((a, b) => a - b);
    const nextCurrentUnit = Math.max(progress?.currentUnit || 1, unitNumber + 1);

    if (progress) {
      await ctx.db.patch(progress._id, {
        completedUnits: nextCompleted,
        currentUnit: nextCurrentUnit,
        lastActivityAt: now,
      });
    } else {
      await ctx.db.insert("userProgress", {
        userId: args.userId as Id<"users">,
        currentUnit: nextCurrentUnit,
        completedUnits: nextCompleted,
        learningDuration: 12,
        uiLanguage: "en",
        lastActivityAt: now,
      });
    }

    const xpEarned = exercisesProcessed * xpPerExercise;
    const newTotalXP = user.totalXP + xpEarned;
    const newLevel = levelFromXp(newTotalXP);

    await ctx.db.patch(user._id, {
      totalXP: newTotalXP,
      level: newLevel,
      lastActiveDate: now,
    });

    if (xpEarned > 0) {
      await upsertDailyActivityByUserId(ctx, user._id, {
        xpEarned,
        exercisesCompleted: exercisesProcessed,
        unitsCompleted: 1,
      });
    }

    return {
      success: true,
      unitNumber,
      mode: args.targetStatus,
      vocabProcessed,
      exercisesProcessed,
      xpEarned,
      totalXP: newTotalXP,
      level: newLevel,
    };
  },
});

// ============= INTERNAL CLEANUP / MIGRATION FUNCTIONS (CLI ONLY) =============
// SECURITY: These were previously public (query/mutation) with no auth check,
// which exposed full user PII and allowed IDOR writes to anyone. They are now
// internalQuery/internalMutation and can only be invoked from trusted backend
// code or via `npx convex run internal.admin.<name>`.

/**
 * Get all users (CLI/migration only).
 */
export const getAllUsersTemp = internalQuery({
  handler: async (ctx) => {
    const users = await ctx.db.query("users").collect();
    return users;
  },
});

/**
 * Update a single user's learning language (CLI/migration only).
 */
export const updateUserLanguageTemp = internalMutation({
  args: {
    userId: v.id("users"),
    learningLanguage: v.union(
      v.literal("en"),
      v.literal("de"),
      v.literal("es"),
      v.literal("fr")
    ),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.userId, {
      learningLanguage: args.learningLanguage,
    });
    return { success: true };
  },
});

/**
 * Get all userProgress documents (CLI/migration only).
 */
export const getAllUserProgressTemp = internalQuery({
  handler: async (ctx) => {
    const allProgress = await ctx.db.query("userProgress").collect();
    return allProgress;
  },
});

/**
 * Remove deprecated currentWeek field from a single userProgress doc (CLI only).
 */
export const removeCurrentWeekFromProgress = internalMutation({
  args: {
    progressId: v.id("userProgress"),
  },
  handler: async (ctx, args) => {
    const progress = await ctx.db.get(args.progressId);
    if (!progress) {
      throw new Error("Progress not found");
    }

    // Replace the entire document without currentWeek
    await ctx.db.replace(args.progressId, {
      userId: progress.userId,
      currentUnit: progress.currentUnit,
      completedUnits: progress.completedUnits,
      learningDuration: progress.learningDuration,
      uiLanguage: progress.uiLanguage,
      lastActivityAt: progress.lastActivityAt,
    });

    return { success: true };
  },
});

/**
 * Batch migration: remove deprecated currentWeek field from ALL userProgress
 * documents in one server-side pass. Run via:
 *   npx convex run internal.admin.removeCurrentWeekFromAllProgress
 * (add `--prod` to target the production deployment).
 */
export const removeCurrentWeekFromAllProgress = internalMutation({
  args: {},
  handler: async (ctx) => {
    const allProgress = await ctx.db.query("userProgress").collect();
    let updated = 0;
    let skipped = 0;

    for (const progress of allProgress) {
      if ("currentWeek" in progress) {
        await ctx.db.replace(progress._id, {
          userId: progress.userId,
          currentUnit: progress.currentUnit,
          completedUnits: progress.completedUnits,
          learningDuration: progress.learningDuration,
          uiLanguage: progress.uiLanguage,
          lastActivityAt: progress.lastActivityAt,
        });
        updated++;
      } else {
        skipped++;
      }
    }

    return { total: allProgress.length, updated, skipped };
  },
});

// ============= BACKUP MANAGEMENT =============

/**
 * Liste alle Backups (Admin only)
 * Zeigt die letzten 100 Backups mit Metadata
 */
export const listBackups = query({
  handler: async (ctx) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");

    return await ctx.db
      .query("backupMetadata")
      .withIndex("by_timestamp")
      .order("desc")
      .take(100);
  },
});

/**
 * Backup-Download-URL generieren (Admin only)
 * URL ist 1 Stunde gültig
 */
export const getBackupUrl = query({
  args: { backupId: v.id("backupMetadata") },
  handler: async (ctx, { backupId }) => {
    const admin = await getAdminUser(ctx);
    if (!admin) throw new Error("Unauthorized");

    const backup = await ctx.db.get(backupId);
    if (!backup) throw new Error("Backup not found");

    // Convex Storage URL generieren (1h gültig)
    const url = await ctx.storage.getUrl(backup.storageId);
    return url;
  },
});

/**
 * Backup manuell auslösen (Superadmin only)
 * Triggert sofort ein Backup ohne auf den Cron Job zu warten
 */
export const triggerBackupNow = mutation({
  handler: async (ctx) => {
    const user = await getAdminUser(ctx);
    if (!user || user.role !== "superadmin") {
      throw new Error("Unauthorized - Superadmin required");
    }

    await ctx.scheduler.runAfter(0, internal.backup.createDatabaseBackup);
    
    return { success: true, message: "Backup triggered" };
  },
});

// Get all email templates (for migrations, requires ADMIN_SECRET)
export const adminGetAllEmailTemplates = query({
  args: {
    adminSecret: v.string(),
  },
  handler: async (ctx, args) => {
    assertAdminSecret(args.adminSecret);

    return await ctx.db.query("emailTemplates").collect();
  },
});

// Get all email signatures (for migrations, requires ADMIN_SECRET)
export const adminGetAllEmailSignatures = query({
  args: {
    adminSecret: v.string(),
  },
  handler: async (ctx, args) => {
    assertAdminSecret(args.adminSecret);

    return await ctx.db.query("emailSignatures").collect();
  },
});

// Upsert email signature (for migrations, requires ADMIN_SECRET)
export const adminUpsertEmailSignature = mutation({
  args: {
    adminSecret: v.string(),
    category: v.union(
      v.literal("transactional"),
      v.literal("subscription"),
      v.literal("marketing")
    ),
    htmlContent: v.string(),
    isActive: v.boolean(),
  },
  handler: async (ctx, args) => {
    assertAdminSecret(args.adminSecret);

    const existing = await ctx.db
      .query("emailSignatures")
      .withIndex("by_category", (q) => q.eq("category", args.category))
      .first();

    if (existing) {
      // Update
      await ctx.db.patch(existing._id, {
        htmlContent: args.htmlContent,
        isActive: args.isActive,
        updatedAt: Date.now(),
      });
      return existing._id;
    } else {
      // Create
      return await ctx.db.insert("emailSignatures", {
        category: args.category,
        htmlContent: args.htmlContent,
        isActive: args.isActive,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }
  },
});

// Upsert email template (for migrations, requires ADMIN_SECRET)
export const adminUpsertEmailTemplate = mutation({
  args: {
    adminSecret: v.string(),
    name: v.string(),
    subject: v.string(),
    htmlContent: v.string(),
    description: v.optional(v.string()),
    variables: v.array(v.string()),
    category: v.union(
      v.literal("transactional"),
      v.literal("subscription"),
      v.literal("marketing")
    ),
    isActive: v.boolean(),
  },
  handler: async (ctx, args) => {
    assertAdminSecret(args.adminSecret);

    const existing = await ctx.db
      .query("emailTemplates")
      .withIndex("by_name", (q) => q.eq("name", args.name))
      .first();

    if (existing) {
      // Update
      await ctx.db.patch(existing._id, {
        subject: args.subject,
        htmlContent: args.htmlContent,
        description: args.description,
        variables: args.variables,
        category: args.category,
        isActive: args.isActive,
        updatedAt: Date.now(),
      });
      return existing._id;
    } else {
      // Create
      return await ctx.db.insert("emailTemplates", {
        name: args.name,
        subject: args.subject,
        htmlContent: args.htmlContent,
        description: args.description,
        variables: args.variables,
        category: args.category,
        isActive: args.isActive,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }
  },
});
