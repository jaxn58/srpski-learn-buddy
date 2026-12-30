import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";

type IndicatorVariant = "default" | "dictionary";

const DICTIONARY_LABEL =
  "font-sans text-[13px] font-semibold leading-none text-[color:var(--ink-soft)]";
const DICTIONARY_BADGE =
  "h-[18px] rounded-[var(--radius-pill)] border-[length:var(--outline-width)] bg-transparent px-1.5 py-0 font-sans text-[13px] font-semibold leading-none";

/**
 * Mastery counter shared by the Exercises section, the vocabulary trainer and
 * the dictionary tables. Shown as a tabular figure, not as a pill.
 * The dictionary table uses the quieter dots-and-label layout.
 */
export function MasteryIndicator({
  correctCount,
  mastered,
  variant = "default",
}: {
  correctCount: number;
  mastered: boolean;
  variant?: IndicatorVariant;
}) {
  const { t } = useTranslation();
  const filled = Math.max(0, Math.min(3, correctCount));
  const tooltip = t("common.mastery.tooltip");
  const done = mastered || correctCount >= 3;

  const figure =
    variant === "dictionary" ? (
      done ? (
        <Badge
          variant="outline"
          className={cn(
            DICTIONARY_BADGE,
            "border-[color:var(--green)] text-[color:var(--green)]",
          )}
          aria-label={t("common.mastery.aria", { filled: 3 })}
        >
          <Check className="size-3" aria-hidden="true" />
          {t("common.mastered")}
        </Badge>
      ) : (
        <span
          className="inline-flex flex-col items-start gap-1 sm:items-center"
          aria-label={t("common.mastery.aria", { filled })}
        >
          <span className="flex items-center gap-1" aria-hidden="true">
            {[0, 1, 2].map((index) => (
              <span
                key={index}
                className={cn(
                  "size-2 rounded-full",
                  index < filled
                    ? "bg-[color:var(--green)]"
                    : "bg-[color:var(--line)]",
                )}
              />
            ))}
          </span>
          <span className={DICTIONARY_LABEL}>
            {filled === 0
              ? t("common.mastery.notStarted")
              : t("common.mastery.ofThree", { filled })}
          </span>
        </span>
      )
    ) : (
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

export function MistakesIndicator({
  count,
  variant = "default",
}: {
  count: number;
  variant?: IndicatorVariant;
}) {
  const { t } = useTranslation();
  if (!count) {
    return variant === "dictionary" ? null : (
      <span className="text-muted-foreground/40">—</span>
    );
  }

  if (variant === "dictionary") {
    return (
      <Badge
        variant="outline"
        className={cn(
          DICTIONARY_BADGE,
          "min-w-5 border-[color:var(--red-deep)] tabular-nums text-[color:var(--red-deep)]",
        )}
        title={t("vocabulary.incorrect")}
      >
        {count}
      </Badge>
    );
  }

  return (
    <span
      className="font-sans text-[20px] font-bold tabular-nums text-[color:var(--red-deep)]"
      title={t("vocabulary.incorrect")}
    >
      {count}
    </span>
  );
}
