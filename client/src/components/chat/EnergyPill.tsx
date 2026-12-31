import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { cn } from "@/lib/utils";
import { getEnergyStatus, isEnergyBlockedByDebt, shouldShowEnergyTopUpCta } from "@/lib/energyStatus";
import { EnergyMark } from "@/components/illustrations/featureMarks";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { TopupDialog } from "@/components/energy/TopupDialog";
import { useTranslation } from "react-i18next";

interface EnergyPillProps {
  className?: string;
}

/**
 * Pill that shows the user's current AI Energy balance.
 * Pure status indicator -- cost previews belong on the action that triggers them.
 */
export function EnergyPill({ className }: EnergyPillProps) {
  const { t } = useTranslation();
  const access = useFeatureAccess();
  if (!access) return null;
  if (access.energy.unlimited) return null;
  if (access.features.teaser && !access.features.buddyChat) return null;
  if (!access.features.buddyChat) return null;

  const { quotaMonthly, usedThisPeriod, topUpBalance, debtBalance, available } = access.energy;
  const { level, classes } = getEnergyStatus({
    available,
    quotaMonthly,
    debtBalance,
  });
  const showDebtWarning = isEnergyBlockedByDebt({ available, debtBalance });
  const showTopUpCta = shouldShowEnergyTopUpCta(level);

  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <TooltipProvider delayDuration={150}>
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              className={cn(
                "inline-flex shrink-0 cursor-default select-none items-center gap-1 rounded-full px-2 py-0.5 text-sm font-semibold transition-colors",
                classes.pill,
              )}
              aria-label={`AI Energy available: ${available}`}
            >
              <EnergyMark className="h-3 w-3" scale={1.16} tone="current" />
              <span className="tabular-nums">{available}</span>
            </span>
          </TooltipTrigger>
          <TooltipContent side="bottom" collisionPadding={12} className="max-w-[220px] px-2.5 py-1.5">
            <div className="space-y-px text-sm leading-snug">
              <div className="font-semibold">{t("energy.title")}</div>
              <div className="flex items-center gap-1 pt-0.5 tabular-nums">
                <EnergyMark className="h-3 w-3 shrink-0" scale={1.16} />
                <span className="font-medium">{Math.max(0, quotaMonthly - usedThisPeriod)}</span>
                <span className="opacity-60">/ {quotaMonthly}</span>
              </div>
              {topUpBalance > 0 && (
                <div className="opacity-70">+{topUpBalance} {t("energy.topUpBalance")}</div>
              )}
              {showDebtWarning && (
                <div className="text-destructive font-medium">
                  {t("energy.debtOutstanding", { amount: debtBalance })}
                </div>
              )}
            </div>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      {showTopUpCta && (
        <TopupDialog>
          <Button
            variant="ghost"
            size="sm"
            className="min-h-11 rounded-full px-2 text-sm font-semibold sm:h-9"
          >
            {t("energy.topUpChatCta")}
          </Button>
        </TopupDialog>
      )}
    </span>
  );
}
