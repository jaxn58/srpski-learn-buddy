import { useState } from "react";
import { Button } from "@/components/ui/button";
import { BrainMark } from "@/components/illustrations/BrainMark";
import { useTranslation } from "react-i18next";
import { ChatModal } from "./ChatModal";
import { useFeatureAccess, canUseBuddy } from "@/hooks/useFeatureAccess";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function FloatingChatButton() {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const access = useFeatureAccess();
  const label = t("chat.floatingButton.askAiBuddy");

  // Hide the Buddy entry point for plans without Buddy or course teaser access.
  if (!canUseBuddy(access)) return null;

  return (
    <>
      <div
        data-ai-buddy=""
        className="fixed right-4 z-[60] bottom-[calc(4rem+1px+1rem+env(safe-area-inset-bottom))] md:bottom-6 md:right-6"
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              onClick={() => setIsOpen(true)}
              size="icon"
              aria-label={label}
              className="size-[52px] rounded-full border border-[color:var(--line)] bg-[color:var(--paper)] p-0 text-[color:var(--ink)] shadow-[var(--shadow-soft)]! hover:bg-[color:var(--paper)] md:size-14"
            >
              <BrainMark className="h-8 w-8 md:h-[34px] md:w-[34px]" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="left">{label}</TooltipContent>
        </Tooltip>
      </div>
      <ChatModal isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  );
}
