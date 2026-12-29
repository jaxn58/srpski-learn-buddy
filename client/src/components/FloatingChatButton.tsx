import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { BrainMark } from "@/components/illustrations/BrainMark";
import { useTranslation } from "react-i18next";
import { ChatModal } from "./ChatModal";
import { useFeatureAccess, canUseBuddy } from "@/hooks/useFeatureAccess";

export function FloatingChatButton() {
  const { t, i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [displayText, setDisplayText] = useState(() => t("chat.floatingButton.text"));
  const access = useFeatureAccess();

  useEffect(() => {
    setDisplayText(t("chat.floatingButton.text"));
  }, [i18n.language, t]);

  // Hide the Buddy entry point for plans without Buddy or course teaser access.
  if (!canUseBuddy(access)) return null;

  return (
    <>
      <div className="fixed right-4 z-50 bottom-[calc(1.5rem+env(safe-area-inset-bottom))] sm:right-12">
        <Button
          onClick={() => setIsOpen(true)}
          size="lg"
          className="h-14 w-14 gap-3 rounded-full border-[2.5px] border-[color:var(--ink)] bg-[color:var(--red)] p-0 font-heading font-extrabold text-[color:var(--primary-foreground)] shadow-[3px_3px_0_var(--ink)] transition-all hover:brightness-105 sm:h-16 sm:w-auto sm:px-6"
        >
          <BrainMark className="h-9 w-11" />
          <span 
            className="hidden sm:inline-block min-w-[140px] text-center"
          >
            {displayText}
          </span>
        </Button>
      </div>
      <ChatModal isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  );
}



