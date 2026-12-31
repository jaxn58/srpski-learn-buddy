import { ThumbsDownMark, ThumbsUpMark } from "@/components/illustrations/appMarks";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

/**
 * The current user document. `_id` is required so this stays assignable when
 * schema depth collapses `Doc<"users">` to an index signature that no longer
 * lists `name` as its own field.
 */
type FeedbackPromptUser = {
  _id: string;
  name?: unknown;
};

export function getChatFeedbackPrompt(
  t: (key: string, options?: { name?: string }) => string,
  user?: FeedbackPromptUser | null
): string {
  const rawName = user?.name;
  const name = typeof rawName === "string" ? rawName : undefined;
  const firstName = name?.trim().split(/\s+/)[0];
  if (firstName) {
    return t("chat.feedback.prompt", { name: firstName });
  }
  return t("chat.feedback.promptNoName");
}

export interface ChatMessageFeedbackProps {
  formattedTime: string;
  prompt: string;
  rating?: string;
  onRateUp: () => void;
  onRateDown: () => void;
}

export function ChatMessageFeedback({
  formattedTime,
  prompt,
  rating,
  onRateUp,
  onRateDown,
}: ChatMessageFeedbackProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 px-2">
      <span className="text-sm text-muted-foreground">{formattedTime}</span>
      <span className="text-sm text-muted-foreground">{prompt}</span>
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          onClick={onRateUp}
          className={cn(
            "p-2.5 rounded-md transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center",
            rating === "up"
              ? "bg-[color:var(--green-soft)] text-[color:var(--green)]"
              : "text-muted-foreground/40 hover:bg-[color:var(--green-soft)] hover:text-[color:var(--green)]"
          )}
          aria-label={t("chat.feedback.helpful")}
        >
          <ThumbsUpMark className="h-4 w-4" tone={rating === "up" ? "current" : undefined} />
        </button>
        <button
          type="button"
          onClick={onRateDown}
          className={cn(
            "p-2.5 rounded-md transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center",
            rating === "down"
              ? "bg-[color:var(--red-soft)] text-[color:var(--red-deep)]"
              : "text-muted-foreground/40 hover:bg-[color:var(--red-soft)] hover:text-[color:var(--red-deep)]"
          )}
          aria-label={t("chat.feedback.notHelpful")}
        >
          <ThumbsDownMark className="h-4 w-4" tone={rating === "down" ? "current" : undefined} />
        </button>
      </div>
    </div>
  );
}
