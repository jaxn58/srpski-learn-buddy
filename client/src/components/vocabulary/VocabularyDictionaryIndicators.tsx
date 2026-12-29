import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useTranslation } from "react-i18next";

/**
 * Mastery counter shared by the Exercises section, the vocabulary trainer and
 * the dictionary tables. Shown as a tabular figure, not as a pill.
 */
export function MasteryIndicator({
  correctCount,
  mastered,
}: {
  correctCount: number;
  mastered: boolean;
}) {
  const { t } = useTranslation();
  const filled = Math.max(0, Math.min(3, correctCount));
  const tooltip = t("common.mastery.tooltip");
  const done = mastered || correctCount >= 3;

  const figure = (
    <span
      className="inline-flex items-baseline gap-1 font-sans text-[20px] font-bold tabular-nums text-[color:var(--ink)]"
      aria-label={t("common.mastery.aria", { filled: done ? 3 : filled })}
    >
      {done ? t("common.mastered") : `${filled}/3`}
    </span>
  );

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex">{figure}</span>
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
}

export function MistakesIndicator({ count }: { count: number }) {
  const { t } = useTranslation();
  if (!count) return <span className="text-muted-foreground/40">—</span>;

  return (
    <span
      className="font-sans text-[20px] font-bold tabular-nums text-[color:var(--red-deep)]"
      title={t("vocabulary.incorrect")}
    >
      {count}
    </span>
  );
}
