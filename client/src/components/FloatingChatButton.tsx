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
      <div className="fixed right-4 z-50 bottom-[calc(1.5rem+env(safe-area-inset-bottom))] sm:right-12">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              onClick={() => setIsOpen(true)}
              size="icon"
              aria-label={label}
              className="size-11 rounded-full border border-[color:var(--line-soft)] bg-[color:var(--paper)] p-0 text-[color:var(--ink)] shadow-[var(--shadow-soft)] hover:bg-[color:var(--paper)]"
            >
              <BrainMark className="h-[26px] w-[30px]" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="left">{label}</TooltipContent>
        </Tooltip>
      </div>
      <ChatModal isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  );
}
