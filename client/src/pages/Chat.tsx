import { useAuth } from "@/_core/hooks/useAuth";
import { useAuth as useClerkAuth } from "@clerk/clerk-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Doc, Id } from "../../../convex/_generated/dataModel";
import { ArrowLeft, Square, Languages, Globe, LifeBuoy, Loader2 } from "lucide-react";
import {
  ExportPdfMark,
  InfoMark,
  SendMark,
  ShieldMark,
  SparklesMark,
} from "@/components/illustrations/appMarks";
import { BrainMark } from "@/components/illustrations/BrainMark";
import { AttachmentsMark, EnergyMark } from "@/components/illustrations/featureMarks";
import { useIsMobile } from "@/hooks/useMobile";
import { useFeatureAccess, canUseChatAttachments, canUseChatLibrary } from "@/hooks/useFeatureAccess";
import { ChatMobileSheet } from "@/components/ChatMobileSheet";
import { toast } from "sonner";
import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { AnimatedPage, AnimatedItem } from "@/components/AnimatedPage";
import { ChatSessionsSidebar } from "@/components/ChatSessionsSidebar";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { ChatMarkdownContent } from "@/components/ChatMarkdownContent";
import { useChatStream } from "@/hooks/useChatStream";
import { ChatAttachmentPreview, ChatPendingAttachment, ChatUploadChip, uploadToConvexStorage } from "@/components/chat/ChatAttachmentPreview";
import { readAttachmentPreviewFacts } from "@shared/chat/pdfPageCount";
import { resolveActiveChatSession } from "@/lib/activeChatSession";
import { EnergyPill } from "@/components/chat/EnergyPill";
import { ChatResponseModeToggle } from "@/components/chat/ChatResponseModeToggle";
import {
  ChatSearchScopeButton,
  ChatSearchScopeCaption,
  ChatSearchScopeChip,
  type ChatSearchScope,
} from "@/components/chat/ChatSearchScope";
import { ChatMessageFeedback, getChatFeedbackPrompt } from "@/components/chat/ChatMessageFeedback";
import { useChatPdfExport } from "@/hooks/useChatPdfExport";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { PageFolderTabs } from "@/components/PageFolderTabs";
import { UnifiedLibraryExplorer } from "@/components/library/UnifiedLibraryExplorer";

type ChatMessageDoc = Doc<"chatMessages">;
type ChatMessageDisplay = ChatMessageDoc & { createdAt?: number };
type ChatSession = Doc<"chatSessions">;

const CONVEX_SITE_URL = import.meta.env.VITE_CONVEX_SITE_URL as string;

export default function Chat() {
  const { user, loading: authLoading } = useAuth();
  const { getToken } = useClerkAuth();
  const { t, i18n } = useTranslation();
  const searchString = useSearch();
  const [, setLocation] = useLocation();
  const [message, setMessage] = useState("");
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [isCreatingSession, setIsCreatingSession] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [activeStreamId, setActiveStreamId] = useState<string | null>(null);
  const [responseMode, setResponseMode] = useState<"compact" | "detailed">("compact");
  const [attachedFile, setAttachedFile] = useState<{
    storageId: string;
    fileName: string;
    fileType: string;
    fileBytes: number;
    pageCount?: number;
    textChars?: number;
    previewUrl?: string;
  } | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [attachQuotaNow, setAttachQuotaNow] = useState(() => Date.now());
  const abortControllerRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachPreviewUrlRef = useRef<string | null>(null);
  const attachedFileRef = useRef<{
    storageId: string;
    fileName: string;
    fileType: string;
    fileBytes: number;
    pageCount?: number;
    textChars?: number;
    previewUrl?: string;
  } | null>(null);
  const pinnedSessionIdRef = useRef<string | null>(null);
  const uploadGenerationRef = useRef(0);
  const uploadFileRef = useRef<File | null>(null);
  const [uploadChip, setUploadChip] = useState<{
    fileName: string;
    progress: number;
    failed: boolean;
  } | null>(null);
  const sendGuardRef = useRef(false);
  const isMobile = useIsMobile();
  const sessions = useQuery(api.chat.getSessions) as ChatSession[] | undefined;
  const hasReadyDocuments = useQuery(api.documents.hasReadyUserDocuments);
  const setSearchScopeMutation = useMutation(api.chat.setSearchScope);
  const searchScopeResetKey = useRef<string | null>(null);
  const uiLang = (typeof navigator !== "undefined" && navigator.language?.startsWith("de")) ? "de" : "en";
  
  const formatMessageTime = (timestamp: number) => {
    const date = new Date(timestamp);
    const options: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hour12: false };
    return date.toLocaleTimeString(i18n.language || 'en', options);
  };
  const progress = useQuery(api.progress.getUserProgress);


  // Live energy preview for the next action (drives the pill overlay and the
  // send-button "not enough Energy" state). RAG is hinted true because the
  // chat surface ships unit context + semantic search by default.
  const attachIsImage = attachedFile?.fileType.startsWith("image/") ?? false;
  const upcomingEnergyEstimate = useQuery(api.chat.estimateEnergyForAction, {
    responseMode,
    ragHinted: true,
    hasImageAttachment: attachIsImage,
    hasFileAttachment: attachedFile != null && !attachIsImage,
    attachmentBytes: attachedFile?.fileBytes,
    ...(attachedFile?.pageCount != null ? { attachmentPageCount: attachedFile.pageCount } : {}),
    ...(attachedFile?.textChars != null ? { attachmentTextChars: attachedFile.textChars } : {}),
  });
  const energyBlocksSend =
    upcomingEnergyEstimate != null &&
    !upcomingEnergyEstimate.unlimited &&
    !upcomingEnergyEstimate.teaserOnly &&
    !upcomingEnergyEstimate.enough;

  const formatEnergyRange = (
    estimate?: { costMin: number; costMax: number; unlimited: boolean; teaserOnly: boolean } | null,
  ): string | null => {
    if (!estimate || estimate.unlimited || estimate.teaserOnly) return null;
    return estimate.costMin === estimate.costMax
      ? `${estimate.costMin}`
      : `${estimate.costMin}\u2013${estimate.costMax}`;
  };

  // Beta banner dismiss state (localStorage-based, per-session until dismissed)
  const BETA_BANNER_KEY = "chat_beta_banner_dismissed";
  const [betaBannerVisible, setBetaBannerVisible] = useState(() => {
    try { return localStorage.getItem(BETA_BANNER_KEY) !== "1"; } catch { return true; }
  });
  const dismissBetaBanner = () => {
    try { localStorage.setItem(BETA_BANNER_KEY, "1"); } catch { /* ignore */ }
    setBetaBannerVisible(false);
  };
  const createSessionMutation = useMutation(api.chat.createSession);
  const sendMessageAction = useAction(api.chat.sendMessage);
  const addMessageMutation = useMutation(api.chat.addMessage);
  const checkRateLimitMutation = useMutation(api.chat.checkMessageRateLimit);
  const createStreamMutation = useMutation(api.streaming.createStream);
  const addStreamingAssistantMsg = useMutation(api.chat.addStreamingAssistantMessage);
  const updateSessionMutation = useMutation(api.chat.updateSession);
  const generateUploadUrl = useMutation(api.documents.generateUploadUrl);
  const featureAccess = useFeatureAccess();
  const [usageOpen, setUsageOpen] = useState(false);

  // Mirror of RATE_LIMITS in convex/chat.ts — kept in sync manually.
  const CHAT_LIMITS = {
    beta: { perMinute: 10, perHour: 60, maxLength: 1500 },
    paid: { perMinute: 20, perHour: 200, maxLength: 3000 },
  } as const;
  const canUploadDocuments = canUseChatAttachments(featureAccess);
  const canUseLibrary = canUseChatLibrary(featureAccess);
  const buddyTab =
    canUseLibrary && new URLSearchParams(searchString).get("tab") === "library"
      ? "library"
      : "chat";
  const attachQuota = useQuery(
    api.documents.getChatAttachmentQuota,
    canUploadDocuments && user ? { now: attachQuotaNow } : "skip"
  );
  const { exportSession, exportingSessionId } = useChatPdfExport();

  const { data: streamData, feedResponse, reset: resetStream } = useChatStream();

  const clearAttachedFile = useCallback(() => {
    if (attachPreviewUrlRef.current) {
      URL.revokeObjectURL(attachPreviewUrlRef.current);
      attachPreviewUrlRef.current = null;
    }
    attachedFileRef.current = null;
    setAttachedFile(null);
  }, []);

  const createNewSession = async (options?: { showSuccessToast?: boolean; keepResponseMode?: boolean }): Promise<string | null> => {
    if (isCreatingSession) return null;
    setIsCreatingSession(true);
    try {
      const sessionId = await createSessionMutation({ title: t('chat.newChat') });
      const sessionIdStr = sessionId as unknown as string;
      pinnedSessionIdRef.current = sessionIdStr;
      setCurrentSessionId(sessionIdStr);
      if (!options?.keepResponseMode) {
        setResponseMode("compact");
      }
      if (options?.showSuccessToast) {
        toast.success(t('chat.newChatSuccess'));
      }
      return sessionIdStr;
    } catch (error) {
      console.error("Failed to create new chat:", error);
      toast.error(t('chat.newChatError'));
      return null;
    } finally {
      setIsCreatingSession(false);
    }
  };

  const prefillHandledRef = useRef(false);

  const consumeSearchParam = useCallback((param: string): string | null => {
    const params = new URLSearchParams(window.location.search);
    const value = params.get(param);
    if (value === null) return null;

    params.delete(param);
    const remaining = params.toString();
    window.history.replaceState(
      {},
      "",
      remaining ? `${window.location.pathname}?${remaining}` : window.location.pathname
    );
    return value;
  }, []);

  const prefillExampleMessage = async (exampleText: string) => {
    const sessionIdToUse = currentSessionId ?? (await createNewSession());
    if (!sessionIdToUse) return;

    setMessage(exampleText);
    requestAnimationFrame(() => {
      setTimeout(() => inputRef.current?.focus(), 0);
    });
  };

  // Deep-link from Chat Library: ?session= opens that chat.
  // A freshly created session stays selected until the list includes it.
  // Otherwise select the latest session when none is active or the current one was removed.
  useEffect(() => {
    if (!sessions) return;

    const sessionParam = consumeSearchParam("session");
    if (sessionParam) {
      const exists = sessions.some((s) => (s._id as unknown as string) === sessionParam);
      if (exists) {
        pinnedSessionIdRef.current = null;
        setCurrentSessionId(sessionParam);
        return;
      }
      toast.error(t("chatSessions.toast.notFound", "Chat not found"));
    }

    const resolved = resolveActiveChatSession({
      sessionIds: sessions.map((s) => s._id as unknown as string),
      currentSessionId,
      pinnedSessionId: pinnedSessionIdRef.current,
    });
    pinnedSessionIdRef.current = resolved.pinnedSessionId;
    if (resolved.sessionId !== currentSessionId) {
      setCurrentSessionId(resolved.sessionId);
    }
  }, [sessions, currentSessionId, consumeSearchParam, t]);

  // Deep-link: read ?prefill= from URL and pre-fill the chat input
  useEffect(() => {
    if (prefillHandledRef.current) return;
    if (!sessions) return;

    const params = new URLSearchParams(window.location.search);
    const prefillText = params.get("prefill");
    if (!prefillText) return;

    prefillHandledRef.current = true;
    consumeSearchParam("prefill");

    const run = async () => {
      const sid = currentSessionId ?? (await createNewSession());
      if (!sid) return;
      setMessage(decodeURIComponent(prefillText));
      requestAnimationFrame(() => {
        setTimeout(() => inputRef.current?.focus(), 0);
      });
    };
    void run();
  }, [sessions, currentSessionId, consumeSearchParam]);

  // Fetch messages for current session - Convex handles reactivity automatically
  const sessionMessages = useQuery(
    api.chat.getMessages,
    currentSessionId ? { sessionId: currentSessionId as Id<"chatSessions"> } : "skip"
  );

  // Use Convex messages directly, with fallback to local state during loading
  const messages = (sessionMessages ?? []) as ChatMessageDisplay[];

  const sessionFeedback = useQuery(
    api.chat.getSessionFeedback,
    currentSessionId ? { sessionId: currentSessionId as Id<"chatSessions"> } : "skip"
  );
  const feedbackByMessage = new Map<Id<"chatMessages">, string>(
    (sessionFeedback ?? []).map(
      (f: { messageId: Id<"chatMessages">; rating: string }) =>
        [f.messageId, f.rating] as [Id<"chatMessages">, string],
    )
  );
  const submitFeedback = useMutation(api.chat.submitMessageFeedback);
  const feedbackPrompt = useMemo(() => getChatFeedbackPrompt(t, user), [t, user]);

  const scrollRafRef = useRef(0);
  const chatWasEmptyRef = useRef(true);
  const emptyChatRef = useRef(true);
  emptyChatRef.current = messages.length === 0;
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    cancelAnimationFrame(scrollRafRef.current);
    // Leerer neuer Chat bleibt oben, damit der Begruessungskreis nicht unter die Tabs scrollt.
    if (messages.length === 0) {
      if (!chatWasEmptyRef.current) scroller.scrollTop = 0;
      chatWasEmptyRef.current = true;
      return;
    }
    chatWasEmptyRef.current = false;
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    });
  }, [messages, streamData.text]);

  // Stream-Status beobachten: wenn fertig, Streaming-State aufräumen
  useEffect(() => {
    if (!activeStreamId) return;
    if (streamData?.status === "done" || streamData?.status === "error") {
      setActiveStreamId(null);
      setIsSending(false);
      abortControllerRef.current = null;
    }
  }, [activeStreamId, streamData?.status]);

  // Fokus zurück auf Input setzen, wenn isSending von true zu false wechselt
  useEffect(() => {
    if (!isSending && inputRef.current) {
      requestAnimationFrame(() => {
        setTimeout(() => {
          if (inputRef.current && !inputRef.current.disabled) {
            inputRef.current.focus();
          }
        }, 10);
      });
    }
  }, [isSending]);

  const handleNewChat = async () => {
    await createNewSession({ showSuccessToast: true });
  };

  const handleSelectSession = async (sessionId: string | null) => {
    pinnedSessionIdRef.current = null;
    setCurrentSessionId(sessionId);
  };

  const handleStopStreaming = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setActiveStreamId(null);
    setIsSending(false);
  }, []);

  const ALLOWED_ATTACH_TYPES = [
    "application/pdf", "text/plain", "text/markdown",
    "image/jpeg", "image/png", "image/webp",
  ];
  const MAX_ATTACH_SIZE: Record<string, number> = {
    "application/pdf": 3 * 1024 * 1024,
    "text/plain":        50 * 1024,
    "text/markdown":     50 * 1024,
    "image/jpeg":     3 * 1024 * 1024,
    "image/png":      3 * 1024 * 1024,
    "image/webp":     3 * 1024 * 1024,
  };

  const compressImage = useCallback((file: File, maxDim = 1024, quality = 0.7): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas not supported"));
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error("Compression failed"))),
          "image/jpeg",
          quality,
        );
      };
      img.onerror = () => reject(new Error("Failed to load image"));
      img.src = URL.createObjectURL(file);
    });
  }, []);

  const clearUploadChip = useCallback(() => {
    uploadGenerationRef.current += 1;
    uploadFileRef.current = null;
    setUploadChip(null);
    setIsUploading(false);
  }, []);

  const beginUpload = useCallback(async (file: File) => {
    const generation = ++uploadGenerationRef.current;
    uploadFileRef.current = file;
    setUploadChip({ fileName: file.name, progress: 0, failed: false });
    setIsUploading(true);
    if (fileInputRef.current) fileInputRef.current.value = "";
    const stillCurrent = () => uploadGenerationRef.current === generation;

    try {
      const previewFacts = await readAttachmentPreviewFacts(file);
      if (!stillCurrent()) return;

      const isImage = file.type.startsWith("image/");
      let uploadBody: Blob = file;
      let uploadType = file.type || "application/octet-stream";

      if (isImage) {
        uploadBody = await compressImage(file);
        uploadType = "image/jpeg";
      }
      if (!stillCurrent()) return;

      const intendedBytes = uploadBody.size;
      const uploadUrl = await generateUploadUrl({
        fileBytes: intendedBytes,
        fileType: uploadType,
        uploadSource: "chat_attachment",
      });
      if (!stillCurrent()) return;

      const storageId = await uploadToConvexStorage(uploadUrl, uploadBody, uploadType, (percent) => {
        if (!stillCurrent()) return;
        setUploadChip((current) =>
          current && !current.failed ? { ...current, progress: percent } : current,
        );
      });
      if (!stillCurrent()) return;

      let previewUrl: string | undefined;
      if (isImage) {
        if (attachPreviewUrlRef.current) {
          URL.revokeObjectURL(attachPreviewUrlRef.current);
        }
        previewUrl = URL.createObjectURL(uploadBody);
        attachPreviewUrlRef.current = previewUrl;
      }
      const attachment = {
        storageId,
        fileName: file.name,
        fileType: uploadType,
        fileBytes: intendedBytes,
        pageCount: previewFacts.pageCount,
        textChars: previewFacts.textChars,
        previewUrl,
      };
      attachedFileRef.current = attachment;
      setAttachedFile(attachment);
      uploadFileRef.current = null;
      setUploadChip(null);
    } catch {
      if (!stillCurrent()) return;
      setUploadChip({ fileName: file.name, progress: 0, failed: true });
    } finally {
      if (stillCurrent()) setIsUploading(false);
    }
  }, [compressImage, generateUploadUrl]);

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_ATTACH_TYPES.includes(file.type)) {
      toast.error(t('chat.unsupportedFile', 'PDF, TXT, MD, JPG, PNG or WebP only'));
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    const maxSize = MAX_ATTACH_SIZE[file.type] ?? 1 * 1024 * 1024;
    if (file.size > maxSize) {
      const isImage = file.type.startsWith("image/");
      const isText = file.type === "text/plain" || file.type === "text/markdown";
      if (isImage) {
        toast.error(t('chat.fileTooLarge.image', 'Images: max. 3 MB'));
      } else if (isText) {
        toast.error(t('chat.fileTooLarge.text', 'Text files: max. 50 KB'));
      } else {
        toast.error(t('chat.fileTooLarge.pdf', 'PDF: max. 3 MB'));
      }
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    void beginUpload(file);
  };

  const retryUpload = () => {
    const file = uploadFileRef.current;
    if (!file || isUploading) return;
    void beginUpload(file);
  };

  const handleSend = async () => {
    if (isSending || sendGuardRef.current || isUploading) return;

    const messageToSend = message;
    const currentAttachment = attachedFileRef.current;
    if (!messageToSend.trim() && !currentAttachment) return;

    sendGuardRef.current = true;
    setIsSending(true);

    try {
      let sessionIdToUse = currentSessionId;
      let createdNow = false;
      if (!sessionIdToUse) {
        const created = await createNewSession({ keepResponseMode: true });
        if (!created) {
          setIsSending(false);
          return;
        }
        sessionIdToUse = created;
        createdNow = true;
      }

      const hasImage = !!currentAttachment && currentAttachment.fileType.startsWith("image/");
      const hasFile = !!currentAttachment && !hasImage;

      await checkRateLimitMutation({
        sessionId: sessionIdToUse as Id<"chatSessions">,
        message: messageToSend,
        responseMode,
        hasImageAttachment: hasImage,
        hasFileAttachment: hasFile,
        attachmentBytes: currentAttachment?.fileBytes,
        ...(currentAttachment?.pageCount != null ? { attachmentPageCount: currentAttachment.pageCount } : {}),
        ...(currentAttachment?.textChars != null ? { attachmentTextChars: currentAttachment.textChars } : {}),
        ragHinted: true,
      });

      await addMessageMutation({
        sessionId: sessionIdToUse as Id<"chatSessions">,
        role: "user",
        content: messageToSend || (currentAttachment ? `[Attached: ${currentAttachment.fileName}]` : ""),
        unitContext: progress?.currentUnit,
        responseMode,
        ...(currentAttachment ? {
          attachmentStorageId: currentAttachment.storageId as Id<"_storage">,
          attachmentFileName: currentAttachment.fileName,
          attachmentMimeType: currentAttachment.fileType,
          attachmentSizeBytes: currentAttachment.fileBytes,
        } : {}),
      });

      setMessage("");
      clearAttachedFile();

      const meData = user as Doc<"users"> | null;
      if (!meData) throw new Error("Not authenticated");

      const streamId = await createStreamMutation({});

      const messageId = await addStreamingAssistantMsg({
        sessionId: sessionIdToUse as Id<"chatSessions">,
        userId: meData._id,
        streamId: streamId as string,
      });

      resetStream();
      setActiveStreamId(streamId as string);

      const abortController = new AbortController();
      abortControllerRef.current = abortController;

      const streamToken = await getToken({ template: "convex" });

      fetch(`${CONVEX_SITE_URL}/chat/stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(streamToken ? { Authorization: `Bearer ${streamToken}` } : {}),
        },
        body: JSON.stringify({
          streamId,
          sessionId: sessionIdToUse,
          messageId,
          responseMode,
          ...(currentAttachment ? {
            attachmentStorageId: currentAttachment.storageId,
            attachmentFileName: currentAttachment.fileName,
            attachmentFileType: currentAttachment.fileType,
            attachmentBytes: currentAttachment.fileBytes,
            ...(currentAttachment.pageCount != null ? { attachmentPageCount: currentAttachment.pageCount } : {}),
            ...(currentAttachment.textChars != null ? { attachmentTextChars: currentAttachment.textChars } : {}),
          } : {}),
        }),
        signal: abortController.signal,
      }).then((response) => {
        if (response.ok && response.body) {
          feedResponse(response);
        } else {
          console.error("Stream response not ok:", response.status);
          toast.error(t('chat.sendError'));
          setActiveStreamId(null);
          setIsSending(false);
        }
      }).catch((err) => {
        if (err.name !== "AbortError") {
          console.error("Stream fetch error:", err);
          toast.error(t('chat.sendError'));
          setActiveStreamId(null);
          setIsSending(false);
        }
      });

      const sessionForTitle = sessions?.find(
        (s) => (s._id as unknown as string) === sessionIdToUse
      );
      if (
        messageToSend.trim() &&
        (createdNow || (sessionForTitle?.title === t('chat.newChat') && (messages?.length ?? 0) <= 1))
      ) {
        const title = messageToSend.slice(0, 20) + (messageToSend.length > 20 ? "..." : "");
        updateSessionMutation({
          sessionId: sessionIdToUse as Id<"chatSessions">,
          title,
        }).catch(() => {});
      }
    } catch (error: any) {
      console.error("Failed to send message:", error);
      setActiveStreamId(null);

      const errorMessage = error.message || t('chat.sendError');

      if (errorMessage.includes('Rate limit exceeded')) {
        if (errorMessage.includes('per minute')) {
          toast.error(t('chat.rateLimit.perMinute'));
        } else if (errorMessage.includes('per hour')) {
          toast.error(t('chat.rateLimit.perHour'));
        } else {
          toast.error(errorMessage);
        }
      } else if (errorMessage.includes('Message too long')) {
        toast.error(t('chat.rateLimit.messageLength'));
      } else if (errorMessage.includes('Duplicate message')) {
        toast.error(t('chat.rateLimit.duplicate'));
      } else {
        toast.error(errorMessage);
      }
      setIsSending(false);
    } finally {
      sendGuardRef.current = false;
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (isUploading) return;
      handleSend();
    }
  };

  const handleInputFocus = () => {
    if (!isMobile) return;
    // Warte auf Tastatur-Animation, dann scrolle Input ins Sichtfeld
    setTimeout(() => {
      // Leerer Chat bleibt oben. Der Autofokus darf den Begruessungskreis nicht unter die Tabs schieben.
      if (emptyChatRef.current) {
        if (scrollRef.current) scrollRef.current.scrollTop = 0;
        return;
      }
      inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      if (scrollRef.current) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      }
    }, 350);
  };

  useEffect(() => {
    if (!currentSessionId || hasReadyDocuments !== false) {
      if (hasReadyDocuments !== false) searchScopeResetKey.current = null;
      return;
    }
    const scope = sessions?.find(
      (s) => (s._id as unknown as string) === currentSessionId
    )?.searchScope;
    if (!scope || scope === "both") return;
    const key = `${currentSessionId}:${scope}`;
    if (searchScopeResetKey.current === key) return;
    searchScopeResetKey.current = key;
    void setSearchScopeMutation({
      sessionId: currentSessionId as Id<"chatSessions">,
      searchScope: "both",
    });
  }, [currentSessionId, hasReadyDocuments, sessions, setSearchScopeMutation]);

  const handleSearchScope = (scope: ChatSearchScope) => {
    if (!currentSessionId) return;
    void setSearchScopeMutation({
      sessionId: currentSessionId as Id<"chatSessions">,
      searchScope: scope,
    }).catch(() => {
      toast.error(t("chat.searchScope.failed"));
    });
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col p-4 gap-4">
        <Skeleton className="h-14 w-full rounded-none" />
        <div className="flex-1 space-y-3 px-4">
          <Skeleton className="h-16 w-3/4 rounded-xl" />
          <Skeleton className="h-16 w-2/3 rounded-xl ml-auto" />
          <Skeleton className="h-16 w-3/4 rounded-xl" />
        </div>
        <Skeleton className="h-14 w-full rounded-xl" />
      </div>
    );
  }

  if (!user) {
    window.location.href = "/";
    return null;
  }

  const currentSession = sessions?.find(
    (s) => (s._id as unknown as string) === currentSessionId
  );
  const searchScope: ChatSearchScope = currentSession?.searchScope ?? "both";

  return (
    <AnimatedPage className="flex flex-col flex-1 min-h-0">
      {/* Mobile-Only Header (ersetzt TopNavigation auf /chat) */}
      {isMobile && (
        <div className="flex items-center gap-2 px-3 py-2 bg-background border-b shrink-0 pt-[env(safe-area-inset-top)]">
          <Link href="/dashboard">
            <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" aria-label={t("chat.backAria")}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex-1 min-w-0">
            <ChatMobileSheet
              currentSessionId={currentSessionId}
              currentSessionTitle={currentSession?.title}
              onSelectSession={handleSelectSession}
              onNewChat={handleNewChat}
              isCreatingSession={isCreatingSession}
            />
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 shrink-0 min-h-[44px] min-w-[44px]"
            aria-label={t('chat.usage.title')}
            onClick={() => setUsageOpen(true)}
          >
            <InfoMark className="h-5 w-5" />
          </Button>
        </div>
      )}

      {canUseLibrary && (
        <div className="px-3 pt-2 sm:px-4 sm:pt-3">
          <PageFolderTabs
            value={buddyTab}
            onValueChange={(value) => {
              setLocation(value === "library" ? "/chat?tab=library" : "/chat");
            }}
            label={t("sidebar.aiBuddy")}
            items={[
              { value: "chat", label: t("chat.tab.chat") },
              { value: "library", label: t("chat.tab.library") },
            ]}
          />
        </div>
      )}

      {buddyTab === "library" ? (
        <div className="flex-1 min-h-0 overflow-y-auto px-3 pt-3 sm:px-4">
          <UnifiedLibraryExplorer routeBase="/chat" />
        </div>
      ) : (
      <div className="flex w-full gap-6 flex-1 min-h-0">
        <ChatSessionsSidebar 
          currentSessionId={currentSessionId}
          onSelectSession={handleSelectSession}
          onNewChat={handleNewChat}
        />
        <div className="flex-1 min-w-0 flex flex-col min-h-0">
          <main className="w-full flex-1 flex flex-col min-h-0">
        <div className="flex min-h-0 flex-1 flex-col rounded-none border-0 bg-[color:var(--paper)] shadow-none sm:rounded-[16px] sm:border sm:border-[color:var(--line-soft)]">
          {/* Top tools row: nur auf Desktop sichtbar */}
          <div className="hidden sm:flex px-4 pt-4 items-center justify-end gap-2">
            {currentSessionId && currentSession && (
              <Button
                variant="outline"
                size="sm"
                className="gap-2"
                disabled={exportingSessionId === currentSessionId}
                onClick={() =>
                  void exportSession(
                    currentSessionId as Id<"chatSessions">,
                    currentSession.title
                  )
                }
              >
                <ExportPdfMark className="h-4 w-4" />
                <span className="hidden sm:inline">{t("chatLibrary.export.action")}</span>
              </Button>
            )}
            <Button variant="outline" size="sm" className="gap-2" onClick={() => setUsageOpen(true)}>
              <InfoMark className="h-4 w-4" />
              <span className="hidden sm:inline">{t('chat.usage.title')}</span>
            </Button>
          </div>
          {/* Beta Banner */}
          {betaBannerVisible && (
            <div className="mx-3 mt-2 flex items-start gap-2 rounded-[10px] border border-[color:var(--line-soft)] bg-[color:var(--blue-soft)] px-3 py-2 text-sm text-[color:var(--ink)] sm:mx-4">
              <SparklesMark className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span className="flex-1 leading-relaxed">{t('chat.beta.banner')}</span>
              <button
                type="button"
                onClick={dismissBetaBanner}
                className="relative ml-1 min-h-11 shrink-0 px-1 py-0.5 text-sm font-semibold underline underline-offset-2 hover:no-underline"
              >
                {t('chat.beta.bannerDismiss')}
              </button>
            </div>
          )}

          {/* Messages Area */}
          <div 
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-4"
          >
            {messages.length === 0 && (() => {
              return (
                <div className="flex flex-col items-center justify-center min-h-full text-center space-y-4 sm:space-y-6">
                  <div className="h-14 w-14 sm:h-20 sm:w-20 rounded-full bg-[color:var(--red-soft)] flex items-center justify-center">
                    <BrainMark className="h-10 w-12 sm:h-12 sm:w-14" />
                  </div>
                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold mb-1 sm:mb-2">{t('chat.welcome.title')}</h2>
                    <p className="text-muted-foreground mb-2">{t('chat.welcome.subtitle')}</p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 max-w-3xl w-full">
                    {[
                      { key: "language", icon: <Languages className="h-4 w-4 text-[color:var(--blue)]" />, bg: "bg-[color:var(--blue-soft)]", text: t('chat.suggestion1') },
                      { key: "culture", icon: <Globe className="h-4 w-4 text-[color:var(--ink)]" />, bg: "bg-[color:var(--gold-soft)]", text: t('chat.suggestion2') },
                      { key: "sos", icon: <LifeBuoy className="h-4 w-4 text-[color:var(--red-deep)]" />, bg: "bg-[color:var(--red-soft)]", text: t('chat.suggestion3') },
                    ].map((s) => (
                      <AnimatedItem key={s.key}>
                        <Card
                          className="group p-4 hover:bg-accent cursor-pointer transition-colors h-full text-left"
                          onClick={() => void prefillExampleMessage(s.text)}
                        >
                          <div className="flex items-center gap-2 mb-2">
                            <div className={cn("h-7 w-7 rounded-full flex items-center justify-center", s.bg)}>
                              {s.icon}
                            </div>
                          </div>
                          <p className="text-sm font-medium leading-relaxed text-[color:var(--ink)]">
                            {s.text}
                          </p>
                        </Card>
                      </AnimatedItem>
                    ))}
                  </div>
                </div>
              );
            })()}
            
            {messages.map((msg: ChatMessageDisplay, idx: number) => {
              const isStreamingMsg = msg.role === "assistant" && msg.streamId && msg.streamId === activeStreamId;
              const displayContent = isStreamingMsg
                ? (streamData?.text || "")
                : msg.content;

              const isUser = msg.role === "user";

              return (
                <div
                  key={msg._id || idx}
                  className={cn("flex", isUser ? "justify-end" : "justify-start")}
                >
                  <div className={cn("flex flex-col max-w-[85%] sm:max-w-[75%]", isUser ? "items-end" : "items-start")}>
                    <div
                      className={cn(
                        "relative rounded-[16px] px-3 py-2 text-sm leading-[1.43] sm:px-4 sm:py-3",
                        isUser
                          ? "rounded-tr-none bg-primary text-primary-foreground"
                          : "rounded-tl-none bg-muted text-foreground"
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute top-0 h-3 w-3",
                          isUser
                            ? "-right-1.5 bg-primary [clip-path:polygon(0_100%,0_0,100%_0)]"
                            : "-left-1.5 bg-muted [clip-path:polygon(100%_100%,100%_0,0_0)]"
                        )}
                      />
                      {msg.role === 'assistant' ? (
                        displayContent ? (
                          <div className={isStreamingMsg ? "streaming-cursor" : undefined}>
                            <ChatMarkdownContent content={displayContent} />
                          </div>
                        ) : (
                          <div className="flex gap-1">
                            <div className="h-2 w-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                            <div className="h-2 w-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                            <div className="h-2 w-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                          </div>
                        )
                      ) : (
                        <>
                          {msg.attachmentStorageId && currentSessionId && msg._id && (
                            <div className="mb-2">
                              <ChatAttachmentPreview
                                sessionId={currentSessionId as Id<"chatSessions">}
                                messageId={msg._id as Id<"chatMessages">}
                                fileName={msg.attachmentFileName}
                                mimeType={msg.attachmentMimeType}
                                tone="userBubble"
                              />
                            </div>
                          )}
                          {displayContent ? (
                            <p className="whitespace-pre-wrap text-sm leading-[1.43]">{displayContent}</p>
                          ) : null}
                        </>
                      )}
                    </div>
                    {msg.role === "assistant" && !isStreamingMsg ? (
                      <ChatSearchScopeCaption
                        scope={msg.searchScope}
                        hasReadyDocuments={hasReadyDocuments === true}
                      />
                    ) : null}
                    {msg.role === "assistant" && msg._id && !isStreamingMsg && currentSessionId ? (
                      <ChatMessageFeedback
                        formattedTime={formatMessageTime(msg._creationTime || msg.createdAt || Date.now())}
                        prompt={feedbackPrompt}
                        rating={feedbackByMessage.get(msg._id as Id<"chatMessages">)}
                        onRateUp={() =>
                          submitFeedback({
                            messageId: msg._id as Id<"chatMessages">,
                            sessionId: currentSessionId as Id<"chatSessions">,
                            rating: "up",
                          })
                        }
                        onRateDown={() =>
                          submitFeedback({
                            messageId: msg._id as Id<"chatMessages">,
                            sessionId: currentSessionId as Id<"chatSessions">,
                            rating: "down",
                          })
                        }
                      />
                    ) : (
                      <span className="mt-1 px-2 text-sm text-muted-foreground">
                        {formatMessageTime(msg._creationTime || msg.createdAt || Date.now())}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Input Area */}
          <div className="rounded-none bg-muted/20 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:rounded-b-[16px] sm:p-4">
            {(attachedFile || uploadChip || searchScope !== "both") && (
              <div className="flex items-center gap-2 px-2 pb-2 flex-wrap">
                {uploadChip && !attachedFile && (
                  <ChatUploadChip
                    fileName={uploadChip.fileName}
                    progress={uploadChip.progress}
                    failed={uploadChip.failed}
                    onRetry={retryUpload}
                    onRemove={clearUploadChip}
                  />
                )}
                {attachedFile && (
                <>
                <ChatPendingAttachment
                  fileName={attachedFile.fileName}
                  fileType={attachedFile.fileType}
                  previewUrl={attachedFile.previewUrl}
                  onRemove={clearAttachedFile}
                />
                {(() => {
                  const analysisCost = formatEnergyRange(upcomingEnergyEstimate);
                  return analysisCost ? (
                    <span className="inline-flex items-center gap-1 text-sm tabular-nums text-muted-foreground">
                      <EnergyMark className="h-3 w-3 shrink-0" scale={1.16} />
                      {t('chat.attachHint.analysisCost', {
                        cost: analysisCost,
                        defaultValue: '≈ {{cost}} Energy to analyze',
                      })}
                    </span>
                  ) : null;
                })()}
                </>
                )}
                <ChatSearchScopeChip
                  value={searchScope}
                  onReset={() => handleSearchScope("both")}
                  disabled={isSending || !currentSessionId}
                />
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".pdf,.txt,.md,.jpg,.jpeg,.png,.webp"
              onChange={handleFileAttach}
            />
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2">
              <div className="order-1 sm:order-2 flex items-center gap-1.5 shrink-0 flex-wrap sm:flex-nowrap">
                <ChatResponseModeToggle
                  value={responseMode}
                  onChange={setResponseMode}
                  disabled={isSending}
                />
                <EnergyPill className="shrink-0" />
                {hasReadyDocuments && (
                  <ChatSearchScopeButton
                    value={searchScope}
                    onChange={handleSearchScope}
                    disabled={isSending || !currentSessionId}
                  />
                )}
                {canUploadDocuments && (
                <Tooltip
                  onOpenChange={(open) => {
                    if (open) setAttachQuotaNow(Date.now());
                  }}
                >
                  <TooltipTrigger asChild>
                    <Button
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading || isSending || !!attachedFile || !!uploadChip}
                      size="icon"
                      variant="ghost"
                      className="rounded-full h-10 w-10 shrink-0"
                      aria-label={t('chat.attachHint.title', 'Supported files')}
                    >
                      {isUploading
                        ? <Loader2 className="h-4 w-4 animate-spin" />
                        : <AttachmentsMark className="h-4 w-4" />}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="top" align="end" collisionPadding={12} className="max-w-[240px] px-2.5 py-1.5">
                    <div className="space-y-px text-sm leading-snug">
                      <div className="font-semibold">{t('chat.attachHint.title', 'Supported files')}</div>
                      <div className="opacity-80">{t('chat.attachHint.images', 'JPG / PNG / WebP — max. 3 MB')}</div>
                      <div className="opacity-80">{t('chat.attachHint.pdf', 'PDF — max. 3 MB')}</div>
                      <div className="opacity-80">{t('chat.attachHint.text', 'TXT / MD — max. 50 KB')}</div>
                      <div className="my-1 border-t border-background/20" />
                      {attachQuota?.unlimited ? (
                        <div className="opacity-80">{t('chat.attachHint.storageUnlimited', 'Storage: unlimited')}</div>
                      ) : attachQuota?.remainingFormatted != null && attachQuota.quotaFormatted != null ? (
                        <div className="opacity-80">
                          {attachQuota.remainingBytes === 0
                            ? t('chat.attachHint.storageExhausted', {
                                used: attachQuota.usedFormatted,
                                quota: attachQuota.quotaFormatted,
                                defaultValue: 'Storage full ({{used}} of {{quota}})',
                              })
                            : t('chat.attachHint.storage', {
                                remaining: attachQuota.remainingFormatted,
                                quota: attachQuota.quotaFormatted,
                                defaultValue: 'Storage: {{remaining}} of {{quota}} left',
                              })}
                        </div>
                      ) : (
                        <div className="opacity-60">{t('chat.attachHint.storageLoading', 'Storage: …')}</div>
                      )}
                      {attachQuota ? (
                        <div className="opacity-80">
                          {attachQuota.dailyRemaining === 0
                            ? t('chat.attachHint.dailyExhausted', {
                                limit: attachQuota.dailyLimit,
                                defaultValue: 'Today: upload limit reached ({{limit}}/day)',
                              })
                            : t('chat.attachHint.daily', {
                                remaining: attachQuota.dailyRemaining,
                                limit: attachQuota.dailyLimit,
                                defaultValue: 'Today: {{remaining}} of {{limit}} uploads left',
                              })}
                        </div>
                      ) : (
                        <div className="opacity-60">{t('chat.attachHint.dailyLoading', 'Today: …')}</div>
                      )}
                    </div>
                  </TooltipContent>
                </Tooltip>
                )}
              </div>
              <div className="order-2 sm:order-1 sm:contents flex items-center gap-2 min-w-0">
                <Input
                  ref={inputRef}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  onKeyPress={handleKeyPress}
                  onFocus={handleInputFocus}
                  placeholder={t('chat.placeholder')}
                  className="flex-1 min-w-0 rounded-full h-11 sm:h-9"
                  disabled={isSending}
                />
                {activeStreamId ? (
                  <Button
                    onClick={handleStopStreaming}
                    size="icon"
                    variant="destructive"
                    className="rounded-full h-11 w-11 sm:h-10 sm:w-10 shrink-0 sm:order-3"
                    title={t('chat.stopGenerating', 'Stop generating')}
                  >
                    <Square className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button
                    onClick={handleSend}
                    disabled={(!message.trim() && !attachedFile) || isSending || isUploading || energyBlocksSend}
                    size="icon"
                    className="rounded-full h-11 w-11 sm:h-10 sm:w-10 shrink-0 sm:order-3"
                    title={isUploading
                      ? t('chat.upload.wait')
                      : energyBlocksSend
                      ? (upcomingEnergyEstimate?.debtBalance ?? 0) > 0
                        ? t('chat.energy.debtBlocked', { amount: upcomingEnergyEstimate?.debtBalance ?? 0 })
                        : t('chat.energy.notEnough', {
                            cost: upcomingEnergyEstimate?.costMax ?? upcomingEnergyEstimate?.cost ?? 0,
                            available: upcomingEnergyEstimate?.available ?? 0,
                          })
                      : undefined}
                  >
                    <SendMark className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
            {!currentSessionId && (
              <div className="text-center mt-2">
                <Button variant="link" size="sm" onClick={handleNewChat} className="text-primary">
                  {t('chat.startNewChat', 'Start a new chat to begin')}
                </Button>
              </div>
            )}
            {energyBlocksSend && (
              <p className="mt-2 px-4 text-center text-sm text-destructive">
                {(upcomingEnergyEstimate?.debtBalance ?? 0) > 0
                  ? t('chat.energy.debtBlocked', { amount: upcomingEnergyEstimate?.debtBalance ?? 0 })
                  : t('chat.energy.notEnough', {
                      cost: upcomingEnergyEstimate?.costMax ?? upcomingEnergyEstimate?.cost ?? 0,
                      available: upcomingEnergyEstimate?.available ?? 0,
                    })}
              </p>
            )}
            <p className="mt-2 px-4 text-center text-sm text-muted-foreground">
              {t('chat.aiDisclaimer', 'AI can make mistakes. Always verify important information.')}
            </p>
          </div>
        </div>
          </main>
        </div>
      </div>
      )}
      {/* Chat Usage Guidelines Dialog — controlled, shared between Desktop and Mobile trigger */}
      <Dialog open={usageOpen} onOpenChange={setUsageOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <InfoMark className="h-5 w-5" />
              {t('chat.usage.title')}
            </DialogTitle>
            <DialogDescription>
              {t('chat.usage.intro')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-2">
            {/* Section 1: Tips as card grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { num: 1, title: t('chat.usage.tip1.title'), desc: t('chat.usage.tip1.desc') },
                { num: 2, title: t('chat.usage.tip2.title'), desc: t('chat.usage.tip2.desc') },
                { num: 3, title: t('chat.usage.tip3.title'), desc: t('chat.usage.tip3.desc') },
              ].map(({ num, title, desc }) => (
                <div key={num} className="flex flex-col gap-2 rounded-[16px] border border-[color:var(--line-soft)] bg-[color:var(--paper)] p-4">
                  <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-primary text-sm font-semibold shrink-0">
                    {num}
                  </div>
                  <p className="font-semibold text-sm">{title}</p>
                  <p className="text-sm leading-relaxed text-muted-foreground">{desc}</p>
                </div>
              ))}
            </div>

            {/* Section 2: How Energy works */}
            <div className="space-y-2 rounded-[16px] border border-[color:var(--line-soft)] bg-[color:var(--paper)] p-4">
              <h3 className="font-semibold text-sm flex items-center gap-2">
                <EnergyMark className="h-4 w-4" scale={1.16} />
                {t('chat.usage.energy.title')}
              </h3>
              <ul className="space-y-1.5 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-0.5">•</span>
                  <span>{t('chat.usage.energy.cost')}</span>
                </li>
                {featureAccess?.source === "subscription" && (
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-0.5">•</span>
                    <span>{t('chat.usage.energy.quota')}</span>
                  </li>
                )}
              </ul>
            </div>

            {/* Section 3: Spam protection */}
            <div className="space-y-2 rounded-[16px] border border-[color:var(--line-soft)] bg-[color:var(--blue-soft)] p-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[color:var(--ink)]">
                <ShieldMark className="h-4 w-4" />
                {t('chat.usage.spam.title')}
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t('chat.usage.spam.intro')}
              </p>
              <ul className="mt-1 space-y-1.5 text-sm text-muted-foreground">
                {featureAccess?.isStaff ? (
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-0.5">•</span>
                    <span>{t('chat.usage.spam.staffNote')}</span>
                  </li>
                ) : featureAccess?.source === "subscription" ? (
                  <>
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-0.5">•</span>
                      <span>{t('chat.usage.spam.limitsPaid', {
                        perMinute: CHAT_LIMITS.paid.perMinute,
                        perHour: CHAT_LIMITS.paid.perHour,
                        maxLength: CHAT_LIMITS.paid.maxLength,
                      })}</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-0.5">•</span>
                      <span>{t('chat.usage.spam.duplicate')}</span>
                    </li>
                  </>
                ) : (
                  <>
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-0.5">•</span>
                      <span>{t('chat.usage.spam.limitsBeta', {
                        perMinute: CHAT_LIMITS.beta.perMinute,
                        perHour: CHAT_LIMITS.beta.perHour,
                        maxLength: CHAT_LIMITS.beta.maxLength,
                      })}</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-0.5">•</span>
                      <span>{t('chat.usage.spam.duplicate')}</span>
                    </li>
                  </>
                )}
              </ul>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </AnimatedPage>
  );
}
