import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { BrainMark } from "@/components/illustrations/BrainMark";
import { HomeMark, TrendUpMark } from "@/components/illustrations/appMarks";
import { CourseMark, VocabularyMark } from "@/components/illustrations/featureMarks";
import { useFeatureAccess, canUseBuddy, canUseLearning } from "@/hooks/useFeatureAccess";
import {
  isPrimaryNavItemActive,
  visiblePrimaryNavItems,
  type PrimaryNavId,
} from "@/lib/primaryNav";
import { cn } from "@/lib/utils";

const ICONS: Record<PrimaryNavId, ReactNode> = {
  home: <HomeMark className="mark-state h-5 w-5" />,
  learn: <CourseMark className="mark-state h-5 w-5" scale={1.31} />,
  vocabulary: <VocabularyMark className="mark-state h-5 w-5" scale={1.14} />,
  aiBuddy: <BrainMark className="h-5 w-6" />,
  progress: <TrendUpMark className="mark-state h-5 w-5" />,
};

export function BottomNavigation() {
  const { t } = useTranslation();
  const [location] = useLocation();
  const featureAccess = useFeatureAccess();
  const showLearning = canUseLearning(featureAccess);
  const showBuddy = canUseBuddy(featureAccess);
  const isBuddyOnly =
    featureAccess !== undefined &&
    !featureAccess.features.learning &&
    featureAccess.features.buddyChat;

  const items = visiblePrimaryNavItems({ isBuddyOnly, showLearning, showBuddy });
  if (items.length === 0) return null;

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-50 border-t border-[color:var(--line)] bg-[color:var(--nav)] pb-[env(safe-area-inset-bottom)] md:hidden"
      aria-label={t("nav.primary")}
    >
      <ul className="mx-auto flex h-16 max-w-7xl items-stretch">
        {items.map((item) => {
          const active = isPrimaryNavItemActive(item, location);
          return (
            <li key={item.id} className="min-w-0 flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-full min-h-11 flex-col items-center justify-center gap-0.5 px-1 font-sans text-[13px] font-semibold",
                  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--blue)]",
                  active
                    ? "text-[color:var(--ink)]"
                    : "text-[color:var(--ink-soft)]"
                )}
              >
                <span
                  className={cn(
                    "inline-flex h-8 min-w-8 items-center justify-center rounded-[10px] px-2",
                    active && "bg-[color:var(--gold)] text-[color:var(--on-gold)]"
                  )}
                >
                  {ICONS[item.id]}
                </span>
                <span className="max-w-full truncate">{t(item.labelKey)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
