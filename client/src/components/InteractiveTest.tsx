import React, { useState, useEffect } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Check, XCircle } from "lucide-react";
import { toast } from "sonner";
import { MarkdownContent } from "@/components/MarkdownContent";
import { MasteryIndicator, MistakesIndicator } from "@/components/vocabulary/VocabularyDictionaryIndicators";
import { BuddyHelpHint } from "@/components/BuddyHelpHint";
import { useTranslation } from "react-i18next";

interface InteractiveTestProps {
  unitNumber: number;
  language: string;
  // Superadmin escape hatch propagated from `UnitView` — when true the
  // component queries the published (live) release instead of the preview.
  // Non-superadmins always see published regardless of this flag (enforced
  // server-side by the underlying Convex queries).
  preferPublished?: boolean;
}

// Local shape of the fields we actually read from the Convex query results.
// Defined here because the generated Convex return types are lost through
// // @ts-ignore TS2589 workarounds in convex/units.ts (large-schema depth limit).
type UnitTestQuestion = {
  questionId: string;
  category: string;
  question: string;
  questionType: string;
  correctAnswer: string;
  order: number;
  acceptableAlternatives?: string[];
  options?: string[];
  hint?: string;
  categoryInstructions?: string;
};

type QuestionProgressEntry = {
  questionId: string;
  correctAttempts: number;
  incorrectAttempts?: number;
  isMastered: boolean;
};

type SubmitCategoryResult = {
  earnedXP: number;
  updatedProgress: QuestionProgressEntry[];
  unitCompleted?: boolean;
};

type UnitContentSections = {
  testIntroduction?: string;
};

export function InteractiveTest({ unitNumber, language, preferPublished }: InteractiveTestProps) {
  const { t } = useTranslation();
  const contentLng = language === "de" ? "de" : "en";
  const tUnit = (key: string, defaultValue?: string) =>
    t(key, {
      lng: contentLng,
      ...(defaultValue === undefined ? {} : { defaultValue }),
    });
  const questions = useQuery(api.units.getUnitInteractiveTest, {
    unitNumber,
    language,
    preferPublished,
  }) as
    | UnitTestQuestion[]
    | undefined;
  const testIntro = useQuery(api.units.getUnitContentSections, {
    unitNumber,
    language,
    preferPublished,
  }) as
    | UnitContentSections
    | undefined;
  const questionProgress = useQuery(api.progress.getQuestionProgress, { unitNumber }) as
    | QuestionProgressEntry[]
    | undefined;
  const submitCategoryResultMutation = useMutation(api.progress.submitCategoryResult);

  // Some older units have the full exercise tables stored in `testIntroduction`.
  // We only want to show a short intro paragraph there (not the exercise tables / answer keys).
  const sanitizeTestIntroduction = (md: string): string => {
    const s = String(md || "").replace(/\r\n/g, "\n");
    if (!s.trim()) return "";

    const cutPoints = [
      // new format (EN) + translated variants (DE)
      s.search(/^\s*###\s+(Exercise|Exercises|\u00dcbung|\u00dcbungen|Aufgabe|Aufgaben)\b/im),
      s.search(/^\s*ex1\b/im), // legacy format (ex1 Translation)
      s.search(/\|\s*QUESTION\s+ID\s*\|/i), // legacy table header
      s.search(/\|\s*Answer\s*\(for database\)\s*\|/i), // legacy answer key header
    ].filter((n) => typeof n === "number" && n >= 0) as number[];

    if (cutPoints.length === 0) return s.trim();
    const idx = Math.min(...cutPoints);
    return s.slice(0, idx).trim();
  };

  /**
   * Some generated/legacy question strings repeat the category instruction, e.g.
   * "Translate into Serbian: day". We already show the category header + instruction,
   * so strip redundant prefixes for display only (do NOT change stored data/validation).
   */
  const formatQuestionForDisplay = (category: string, question: string): string => {
    const raw = String(question || "").trim();
    if (!raw) return raw;

    const cat = String(category || "").trim().toLowerCase();
    if (!cat.includes("translation")) return raw;

    // Common variants seen in generated content (case-insensitive).
    const patterns: RegExp[] = [
      /^translate\s+into\s+serbian\s*:\s*/i,
      /^translate\s+to\s+serbian\s*:\s*/i,
      /^translate\s+(?:the\s+following\s+)?(?:english\s+)?(?:sentences?\s+)?(?:into|to)\s+serbian\s*:\s*/i,
      /^translation\s+into\s+serbian\s*:\s*/i,
    ];

    let next = raw;
    for (const re of patterns) {
      next = next.replace(re, "");
    }
    next = next.trim();
    return next || raw;
  };
  
  const normalizeAnswer = (value: string) => {
    return (value ?? "")
      .trim()
      .toLowerCase()
      // diacritics: c/c/s/z variants fold via unicode decomposition
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      // Serbian keyboard fallback: d-with-stroke is often typed as plain "d"
      .replace(/\u0111/g, "d")
      // strip punctuation
      .replace(/[.,!?;:'"()\[\]{}\-\u2013\u2014\u2026\u00a1\u00bf]/g, "")
      // collapse whitespace
      .replace(/\s+/g, " ")
      .trim();
  };

  // State for answers and block-level checking
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<Record<string, boolean | null>>({}); // true=correct, false=incorrect, null=unchecked
  const [checkedCategories, setCheckedCategories] = useState<Set<string>>(new Set());
  const [categoryResults, setCategoryResults] = useState<Record<string, {correct: number, total: number}>>({});
  const [categoryXP, setCategoryXP] = useState<Record<string, number>>({});
  
  // Mastery tracking per question (from backend)
  const [questionMastery, setQuestionMastery] = useState<Record<string, {
    correctAttempts: number,
    incorrectAttempts?: number,
    isMastered: boolean
  }>>({});

  // Load question mastery status from backend
  useEffect(() => {
    if (questionProgress) {
      const masteryMap: Record<string, {correctAttempts: number, incorrectAttempts?: number, isMastered: boolean}> = {};
      questionProgress.forEach(p => {
        masteryMap[p.questionId] = {
          correctAttempts: p.correctAttempts,
          incorrectAttempts: p.incorrectAttempts,
          isMastered: p.isMastered
        };
      });
      setQuestionMastery(masteryMap);
    }
  }, [questionProgress]);

  if (!questions || questions.length === 0) {
    return (
      <div className="py-8 text-center text-muted-foreground">
        No interactive test available for this unit yet.
      </div>
    );
  }

  const handleAnswerChange = (questionId: string, category: string, value: string) => {
    // Don't allow changes if category is already checked
    if (checkedCategories.has(category)) return;
    setAnswers(prev => ({ ...prev, [questionId]: value }));
  };

  const checkCategoryAnswers = async (category: string) => {
    const categoryQuestions = questions.filter(q => q.category === category);
    
    // Check all answers
    const questionResults: Array<{questionId: string, isCorrect: boolean}> = [];
    const newFeedback: Record<string, boolean> = {};
    let correctCount = 0;

    for (const q of categoryQuestions) {
      const userAnswer = answers[q.questionId];
      if (!userAnswer) {
        newFeedback[q.questionId] = false;
        questionResults.push({ questionId: q.questionId, isCorrect: false });
        continue;
      }

      let isCorrect = false;
      if (q.questionType === "multipleChoice") {
        isCorrect = userAnswer === q.correctAnswer;
      } else {
        const normalizedAnswer = normalizeAnswer(userAnswer);
        const normalizedCorrect = normalizeAnswer(q.correctAnswer);
        const alternatives = q.acceptableAlternatives?.map(a => normalizeAnswer(a)) || [];
        isCorrect = normalizedAnswer === normalizedCorrect || alternatives.includes(normalizedAnswer);
      }

      newFeedback[q.questionId] = isCorrect;
      questionResults.push({ questionId: q.questionId, isCorrect });
      if (isCorrect) correctCount++;
    }

    // Update feedback state
    setFeedback(prev => ({ ...prev, ...newFeedback }));

    // Submit to backend
    try {
      const result = (await submitCategoryResultMutation({
        unitNumber,
        category,
        questionResults,
      })) as SubmitCategoryResult;

      // Update category results and XP
      setCategoryResults(prev => ({
        ...prev,
        [category]: { correct: correctCount, total: categoryQuestions.length }
      }));
      setCategoryXP(prev => ({ ...prev, [category]: result.earnedXP }));

      // Update mastery state with new progress
      const updatedMastery: Record<string, {correctAttempts: number, incorrectAttempts?: number, isMastered: boolean}> = {};
      result.updatedProgress.forEach(p => {
        updatedMastery[p.questionId] = {
          correctAttempts: p.correctAttempts,
          incorrectAttempts: p.incorrectAttempts,
          isMastered: p.isMastered
        };
      });
      setQuestionMastery(prev => ({ ...prev, ...updatedMastery }));

      // Mark category as checked
      setCheckedCategories(prev => new Set(prev).add(category));

      // Show toast with result
      if (result.unitCompleted) {
        toast.success(t("unit.unitCompleted"));
      } else if (result.earnedXP > 0) {
        toast.success(t("interactiveTest.toastEarnedXp", { xp: result.earnedXP }));
      } else {
        const incorrectInThisCheck = categoryQuestions.length - correctCount;
        if (incorrectInThisCheck > 0) {
          toast.info(t("interactiveTest.toastSavedNoXp"));
        } else {
          toast.info(t("interactiveTest.toastAllMastered"));
        }
      }
    } catch (error) {
      console.error("Failed to submit category result:", error);
      toast.error(t("interactiveTest.toastSaveFailed"));
    }
  };

  const resetCategory = (category: string) => {
    const categoryQuestions = questions.filter(q => q.category === category);
    
    // Clear answers and feedback for this category
    const newAnswers = { ...answers };
    const newFeedback = { ...feedback };
    categoryQuestions.forEach(q => {
      delete newAnswers[q.questionId];
      delete newFeedback[q.questionId];
    });
    
    setAnswers(newAnswers);
    setFeedback(newFeedback);
    
    // Uncheck category
    const newChecked = new Set(checkedCategories);
    newChecked.delete(category);
    setCheckedCategories(newChecked);
    
    // Clear category results and XP display
    const newResults = { ...categoryResults };
    const newXP = { ...categoryXP };
    delete newResults[category];
    delete newXP[category];
    setCategoryResults(newResults);
    setCategoryXP(newXP);
    
    // Note: Mastery status is NOT reset (stays in backend)
  };

  const allCategoryQuestionsAnswered = (category: string) => {
    const categoryQuestions = questions.filter(q => q.category === category);
    return categoryQuestions.every(q => answers[q.questionId]?.trim());
  };

  const getEncouragementMessage = (result: {correct: number, total: number}, earnedXP: number) => {
    const percentage = (result.correct / result.total) * 100;
    
    if (percentage === 100) {
      if (earnedXP === 0) return t("interactiveTest.encouragement.perfectMastered");
      return t("interactiveTest.encouragement.perfectOutstanding");
    } else if (percentage >= 80) {
      return t("interactiveTest.encouragement.excellent");
    } else if (percentage >= 60) {
      return t("interactiveTest.encouragement.goodJob");
    } else if (percentage >= 40) {
      return t("interactiveTest.encouragement.notBad");
    } else {
      return t("interactiveTest.encouragement.keepPracticing");
    }
  };

  // Group questions by category, sorted by the first question's order in each category
  const categories = Array.from(new Set(questions.map(q => q.category))).sort((a, b) => {
    const minOrderA = Math.min(...questions.filter(q => q.category === a).map(q => q.order));
    const minOrderB = Math.min(...questions.filter(q => q.category === b).map(q => q.order));
    return minOrderA - minOrderB;
  });

  return (
    <div className="w-full space-y-8 sm:space-y-12">
      {/* Test Introduction */}
      {testIntro?.testIntroduction && sanitizeTestIntroduction(testIntro.testIntroduction) && (
        <div className="mb-8">
          <MarkdownContent
            content={sanitizeTestIntroduction(testIntro.testIntroduction)}
            className="text-[color:var(--ink-soft)]"
            compactOnMobile
            unitLayout
          />
        </div>
      )}

      {categories.map(category => {
        const categoryQuestions = questions.filter(q => q.category === category);
        const instructions = categoryQuestions[0]?.categoryInstructions;
        const isCategoryChecked = checkedCategories.has(category);
        const allAnswered = allCategoryQuestionsAnswered(category);
        
        return (
          <div key={category} className="space-y-6">
            {/* Category Title */}
            <div>
              <h2 className="mb-2 text-[20px] font-semibold">
                {tUnit(`unit.exerciseCategory.${category}`, category.replace(/([A-Z])/g, " $1").trim())}
              </h2>
              {instructions && (
                <p className="mb-4 text-base font-semibold text-[color:var(--ink)]">
                  {instructions}
                </p>
              )}
            </div>
            
            {/* Questions (Vocabulary-like table with Mastery/Mistakes columns) */}
            <div className="lw-data-table">
              <div className="lw-data-table-head grid grid-cols-[1fr] items-center gap-3 sm:grid-cols-[1fr_160px_120px_56px]">
                <div title="Question & answer">{tUnit("unit.tab.exercises")}</div>
                <div className="hidden sm:block text-center" title="Progress toward mastery (3 correct)">
                  {tUnit("unit.vocabTable.mastery")}
                </div>
                <div className="hidden sm:block text-center" title="Incorrect attempts">
                  {tUnit("unit.vocabTable.mistakes")}
                </div>
                <div className="hidden sm:block" />
              </div>

              {categoryQuestions.map((q) => {
                const isSubmitted = isCategoryChecked;
                const isCorrect = feedback[q.questionId] === true;
                const isIncorrect = feedback[q.questionId] === false;
                const progressForQuestion = questionMastery[q.questionId];
                const correctAttempts = Math.max(0, Number(progressForQuestion?.correctAttempts ?? 0) || 0);
                const incorrectAttempts = Math.max(0, Number(progressForQuestion?.incorrectAttempts ?? 0) || 0);
                const isMastered = Boolean(progressForQuestion?.isMastered) || correctAttempts >= 3;

                const renderInlineInput = () => {
                  const parts = q.question.split(/_+/);
                  const blanks = q.question.match(/_+/g) || [];
                  const inputWidth = q.questionType === "dialogue" ? "w-48" : "w-32";

                  return (
                    <div className="leading-9 text-foreground">
                      {parts.map((part, idx) => (
                        <React.Fragment key={idx}>
                          {part}
                          {idx < blanks.length && (
                            <Input
                              placeholder="..."
                              value={answers[q.questionId] || ""}
                              onChange={(e) => handleAnswerChange(q.questionId, category, e.target.value)}
                              disabled={isCategoryChecked}
                              className={`mx-1.5 inline-block h-11 align-middle ${inputWidth} text-sm ${
                                isCorrect ? "border-[color:var(--green)]" : isIncorrect ? "border-[color:var(--red-deep)]" : ""
                              }`}
                            />
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  );
                };

                const renderAnswerInput = () => {
                  const isInline =
                    q.questionType === "fillInBlank" ||
                    q.questionType === "matching" ||
                    (q.questionType === "dialogue" && q.question.includes("_"));

                  if (isInline) return renderInlineInput();

                  if (q.questionType === "multipleChoice") {
                    return (
                      <RadioGroup
                        value={answers[q.questionId] || ""}
                        onValueChange={(val) => handleAnswerChange(q.questionId, category, val)}
                        disabled={isCategoryChecked}
                      >
                      <div className="space-y-2">
                        {q.options?.map((option, optIdx) => (
                          <div
                            key={optIdx}
                            className={`flex items-start gap-2 ${
                              isSubmitted && option === q.correctAnswer
                                ? "font-medium text-[color:var(--green)]"
                                : isSubmitted && answers[q.questionId] === option && option !== q.correctAnswer
                                  ? "text-[color:var(--red-deep)]"
                                  : ""
                            }`}
                          >
                            <RadioGroupItem value={option} id={`${q.questionId}-${optIdx}`} />
                            <Label htmlFor={`${q.questionId}-${optIdx}`} className="min-w-0 flex-1 cursor-pointer">
                              {option}
                            </Label>
                          </div>
                        ))}
                      </div>
                      </RadioGroup>
                    );
                  }

                  // translation / dialogue (no blanks)
                  if (q.questionType === "translation" || (q.questionType === "dialogue" && !q.question.includes("_"))) {
                    return (
                      <Input
                        placeholder={t("interactiveTest.answerPlaceholder")}
                        value={answers[q.questionId] || ""}
                        onChange={(e) => handleAnswerChange(q.questionId, category, e.target.value)}
                        disabled={isCategoryChecked}
                        className={`h-11 max-w-md ${isCorrect ? "border-[color:var(--green)]" : isIncorrect ? "border-[color:var(--red-deep)]" : ""}`}
                      />
                    );
                  }

                  // fallback (shouldn't happen)
                  return null;
                };

                return (
                  <div
                    key={q.questionId}
                    className="lw-data-table-row grid grid-cols-[1fr] sm:grid-cols-[1fr_160px_120px_56px] items-start gap-3 transition-colors hover:bg-accent/3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-start gap-2">
                        <div className="shrink-0 flex items-center gap-2 pt-0.5">
                          <span className="font-medium text-muted-foreground">{q.order}.</span>
                        </div>
                        <div className="min-w-0 flex-1 space-y-2">
                          {/* Question text */}
                          {q.questionType === "fillInBlank" || q.questionType === "matching" || q.questionType === "dialogue" ? null : (
                            <p className="text-foreground">{formatQuestionForDisplay(category, q.question)}</p>
                          )}

                          {/* Input */}
                          {renderAnswerInput()}

                          <div className="flex items-center gap-3 sm:hidden">
                            <MasteryIndicator correctCount={correctAttempts} mastered={isMastered} variant="dictionary" />
                            <MistakesIndicator count={incorrectAttempts} variant="dictionary" />
                          </div>

                          {/* Hint */}
                          {q.hint && !isSubmitted && (
                            <p className="text-sm italic text-muted-foreground">Hint: {q.hint}</p>
                          )}

                          {/* Feedback */}
                          {isSubmitted && (
                            <div className="text-sm">
                              <span className={`inline-flex items-center gap-1 font-medium ${isCorrect ? "text-[color:var(--green)]" : "text-[color:var(--red-deep)]"}`}>
                                {isCorrect ? (
                                  <>
                                    <Check className="h-4 w-4" />
                                    {t("progress.correct")}
                                  </>
                                ) : (
                                  <>
                                    <XCircle className="h-4 w-4" />
                                    {t("progress.incorrect")}
                                  </>
                                )}
                              </span>
                              {isIncorrect && (
                                <>
                                  <p className="mt-1 text-sm text-[color:var(--red-deep)]">
                                    Correct answer: <strong>{q.correctAnswer}</strong>
                                  </p>
                                  <BuddyHelpHint
                                    exerciseQuestion={q.question}
                                    correctAnswer={q.correctAnswer}
                                    userAnswer={answers[q.questionId] || ""}
                                    unitNumber={unitNumber}
                                    questionContext={q.questionType === "multipleChoice" ? "multiple-choice" : "fill-in-blank"}
                                    questionId={q.questionId}
                                    delay={0.2}
                                  />
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="hidden sm:flex pt-0.5 justify-center">
                      <MasteryIndicator correctCount={correctAttempts} mastered={isMastered} variant="dictionary" />
                    </div>

                    <div className="hidden sm:flex pt-0.5 justify-center">
                      <MistakesIndicator count={incorrectAttempts} variant="dictionary" />
                    </div>

                    <div className="hidden sm:block" />
                  </div>
                );
              })}
            </div>

            {/* Category Action Buttons */}
            <div className="flex flex-col gap-3 pt-4 sm:flex-row sm:flex-wrap sm:items-center">
              {!isCategoryChecked ? (
                <>
                  <Button 
                    onClick={() => checkCategoryAnswers(category)} 
                    disabled={!allAnswered}
                    className="h-11 w-full bg-primary hover:bg-primary/90 sm:w-auto disabled:opacity-100 disabled:border disabled:border-[color:var(--line-soft)] disabled:bg-[color:var(--paper)] disabled:text-[color:var(--ink-soft)] disabled:hover:bg-[color:var(--paper)]"
                  >
                    Check Answers
                  </Button>
                  {!allAnswered && (
                    <p className="text-sm text-muted-foreground">
                      {t('interactiveTest.checkAnswersHint')}
                    </p>
                  )}
                </>
              ) : (
                <>
                  {/* XP Display with Animation */}
                  <div className="min-w-0 flex-1 rounded-[16px] border border-[color:var(--line-soft)] bg-[color:var(--green-soft)] px-4 py-3 animate-in fade-in slide-in-from-bottom-2 sm:px-6 sm:py-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                      <div className="text-xl font-bold text-[color:var(--green)] animate-in zoom-in delay-150 sm:text-2xl">
                        +{categoryXP[category]} XP
                      </div>
                      {categoryResults[category] && (
                        <div className="text-sm text-[color:var(--ink)]">
                          {getEncouragementMessage(categoryResults[category], categoryXP[category])}
                        </div>
                      )}
                    </div>
                  </div>
                  <Button 
                    onClick={() => resetCategory(category)} 
                    variant="outline"
                    className="h-11 w-full sm:w-auto"
                  >
                    Reset
                  </Button>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}













