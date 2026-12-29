import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { BrainMark } from "@/components/illustrations/BrainMark";
import { useTranslation } from "react-i18next";
import { ChatModal } from "./ChatModal";
import { useFeatureAccess, canUseBuddy } from "@/hooks/useFeatureAccess";

export function FloatingChatButton({
  placement = "floating",
}: {
  placement?: "floating" | "header";
}) {
  const { t, i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [displayText, setDisplayText] = useState(() => t("chat.floatingButton.text"));
  const access = useFeatureAccess();

  useEffect(() => {
    setDisplayText(t("chat.floatingButton.text"));
  }, [i18n.language, t]);

  // Hide the Buddy entry point for plans without Buddy or course teaser access.
  if (!canUseBuddy(access)) return null;

  const button = (
    <Button
      onClick={() => setIsOpen(true)}
      size="lg"
      aria-label={displayText}
      className="h-12 gap-2 rounded-[10px] border border-[color:var(--line-soft)] bg-[color:var(--paper)] px-3 font-sans text-[15px] font-semibold text-[color:var(--ink)] shadow-[var(--shadow-soft)] hover:bg-[color:var(--paper)] sm:h-12 sm:px-4"
    >
      <BrainMark className="h-[26px] w-[30px]" />
      {placement === "floating" && (
        <span className="hidden sm:inline-block min-w-[140px] text-center">
          {displayText}
        </span>
      )}
    </Button>
  );

  return (
    <>
      {placement === "header" ? (
        <div className="md:hidden">{button}</div>
      ) : (
        <div className="fixed right-4 z-50 hidden bottom-[calc(1.5rem+env(safe-area-inset-bottom))] sm:right-12 md:block">
          {button}
        </div>
      )}
      <ChatModal isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  );
}



