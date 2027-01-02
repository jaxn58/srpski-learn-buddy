import { ChevronRight } from "lucide-react";
import { FeedbackMark } from "@/components/illustrations/appMarks";
import { BrainMark } from "@/components/illustrations/BrainMark";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { useBuddyModal } from "@/contexts/BuddyModalContext";

interface BuddyHelpHintProps {
  serbianWord?: string;
  exerciseQuestion?: string;
  correctAnswer: string;
  userAnswer: string;
  unitNumber?: number | string;
  questionContext?: "vocabulary-quiz" | "fill-in-blank" | "multiple-choice" | "exercise";
  questionId?: string;
  delay?: number;
}

export function BuddyHelpHint(props: BuddyHelpHintProps) {
  const { t } = useTranslation();
  const { delay = 0.45, unitNumber, questionId } = props;

  const unitPart = unitNumber ? ` (Unit ${unitNumber})` : "";

  let prefill: string;
  if (props.questionContext === "vocabulary-quiz" && props.serbianWord) {
    prefill = t("buddy.prefill.wordWrong", {
      word: props.serbianWord,
      unitPart,
      userAnswer: props.userAnswer,
      correctAnswer: props.correctAnswer,
    });
  } else if (props.exerciseQuestion) {
    prefill = t("buddy.prefill.exerciseWrong", {
      unitPart,
      question: props.exerciseQuestion,
      userAnswer: props.userAnswer,
      correctAnswer: props.correctAnswer,
    });
  } else if (props.serbianWord) {
    prefill = t("buddy.prefill.wordWrongGeneric", {
      word: props.serbianWord,
      unitPart,
      userAnswer: props.userAnswer,
      correctAnswer: props.correctAnswer,
    });
  } else {
    prefill = t("buddy.prefill.questionWrong", {
      unitPart,
      userAnswer: props.userAnswer,
      correctAnswer: props.correctAnswer,
    });
  }
  const { openBuddyModal, askedQuestions } = useBuddyModal();

  const parsedUnit = typeof unitNumber === "number" ? unitNumber
    : typeof unitNumber === "string" ? parseInt(unitNumber, 10) || undefined
    : undefined;

  const asked = questionId ? askedQuestions[questionId] : undefined;

  if (asked) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay }}
        className="inline-block"
      >
        <div
          role="button"
          tabIndex={0}
          onClick={() => openBuddyModal("", parsedUnit)}
          onKeyDown={(e) => e.key === "Enter" && openBuddyModal("", parsedUnit)}
          className="mt-3 inline-flex items-center gap-2 rounded-lg border border-muted bg-muted/30 px-3 py-2 cursor-pointer hover:bg-muted/50 transition-colors"
        >
          <FeedbackMark className="h-4 w-4 text-muted-foreground shrink-0" />
          <p className="text-xs text-muted-foreground leading-tight">
            {t("buddy.alreadyAsked", "Already explained by Learn Buddy")}
          </p>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="inline-block"
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => openBuddyModal(prefill, parsedUnit, questionId)}
        onKeyDown={(e) => e.key === "Enter" && openBuddyModal(prefill, parsedUnit, questionId)}
        className="mt-3 inline-flex items-center gap-2.5 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2.5 cursor-pointer hover:bg-primary/10 transition-colors"
      >
        <BrainMark className="h-7 w-8 shrink-0" />
        <div>
          <p className="text-sm font-medium leading-tight">
            {t("buddy.errorHelp.title", "Need help with this?")}
          </p>
          <p className="text-xs text-muted-foreground leading-tight">
            {t("buddy.errorHelp.desc", "Learn Buddy can explain this to you.")}
          </p>
        </div>
        <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
      </div>
    </motion.div>
  );
}
