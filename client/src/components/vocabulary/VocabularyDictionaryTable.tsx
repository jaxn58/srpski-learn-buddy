import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { BrainMark } from "@/components/illustrations/BrainMark";
import { AudioMark } from "@/components/illustrations/featureMarks";
import { useTranslation } from "react-i18next";
import { useBuddyModal } from "@/contexts/BuddyModalContext";
import { MasteryIndicator, MistakesIndicator } from "@/components/vocabulary/VocabularyDictionaryIndicators";
import { VocabNoteText } from "@/components/vocabulary/VocabNoteText";

export type VocabularyDictionaryRow = {
  id: string;
  serbian: string;
  translation: string;
  note?: string | null;
  audioStorageId?: string | null;
  unitNumber?: number;
  mastery: {
    correctCount: number;
    incorrectCount: number;
    mastered: boolean;
  };
};

export function VocabularyDictionaryTable({
  rows,
  onPlayAudio,
  playingAudioId,
  loadingAudioId,
  contentLanguage,
}: {
  rows: VocabularyDictionaryRow[];
  onPlayAudio: (args: {
    vocabularyId: string;
    serbianWord: string;
    unitNumber?: number;
    audioStorageId?: string | null;
  }) => void;
  playingAudioId: string | null;
  loadingAudioId: string | null;
  contentLanguage?: string;
}) {
  const { t: tUi } = useTranslation();
  const lng = contentLanguage === "de" ? "de" : contentLanguage === "en" ? "en" : undefined;
  const t = (
    key: string,
    options?: string | Record<string, string | number>,
  ) =>
    tUi(key, {
      ...(lng ? { lng } : {}),
      ...(typeof options === "string" ? { defaultValue: options } : options),
    });
  const { openBuddyModal } = useBuddyModal();
  if (!rows.length) return null;

  return (
    <div className="overflow-hidden rounded-[16px] border border-[color:var(--line-soft)] bg-card">
      {/* Column header */}
      <div className="grid grid-cols-[44px_1fr_56px] sm:grid-cols-[40px_1fr_160px_120px_56px] items-center gap-3 bg-muted/25 px-4 py-2 text-sm font-semibold text-[color:var(--ink-soft)]">
        <div className="flex items-center justify-center" title="Audio">
          <AudioMark className="h-4 w-4" scale={1.48} />
        </div>
        <div title="Word & meaning">{t("unit.vocabTable.header")}</div>
        <div className="hidden sm:block text-center" title="Progress toward mastery (3 correct)">
          {t("unit.vocabTable.mastery")}
        </div>
        <div className="hidden sm:block text-center" title="Incorrect attempts">
          {t("unit.vocabTable.mistakes")}
        </div>
        <div />
      </div>

      {rows.map((row) => {
        const isPlaying = playingAudioId === row.id;
        const isLoading = loadingAudioId === row.id;
        const correctCount = Math.max(0, Number(row.mastery.correctCount) || 0);
        const incorrectCount = Math.max(0, Number(row.mastery.incorrectCount) || 0);
        const mastered = Boolean(row.mastery.mastered) || correctCount >= 3;

        return (
          <div
            key={row.id}
            className="grid grid-cols-[44px_1fr_56px] sm:grid-cols-[40px_1fr_160px_120px_56px] items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/3"
          >
            <Button
              variant="ghost"
              size="icon-sm"
              className="size-11 sm:size-8"
              onClick={() =>
                onPlayAudio({
                  vocabularyId: row.id,
                  serbianWord: row.serbian,
                  unitNumber: row.unitNumber,
                  audioStorageId: row.audioStorageId,
                })
              }
              disabled={isLoading}
              aria-label={isLoading ? "Generating audio" : "Play pronunciation"}
              title={isLoading ? "Generating audio..." : "Play pronunciation"}
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <AudioMark
                  className="h-[22px] w-[22px]"
                  scale={1.26}
                  playing={isPlaying}
                />
              )}
            </Button>

            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <span className="font-semibold text-foreground">{row.serbian}</span>
              </div>
              <div className="mt-0.5 text-sm text-muted-foreground">
                <span>{row.translation}</span>
              </div>
              {row.note && row.note.trim() && (
                <VocabNoteText
                  note={row.note}
                  language={contentLanguage}
                  className="mt-1 text-sm text-muted-foreground italic"
                />
              )}
              {/* Compact mastery/mistakes only visible on mobile */}
              <div className="mt-1 flex items-start gap-3 sm:hidden">
                <MasteryIndicator
                  correctCount={correctCount}
                  mastered={mastered}
                  variant="dictionary"
                />
                {incorrectCount > 0 && (
                  <MistakesIndicator count={incorrectCount} variant="dictionary" />
                )}
              </div>
            </div>

            <div className="hidden sm:flex items-center justify-center">
              <MasteryIndicator
                correctCount={correctCount}
                mastered={mastered}
                variant="dictionary"
              />
            </div>

            <div className="hidden sm:flex items-center justify-center">
              {incorrectCount > 0 && (
                <MistakesIndicator count={incorrectCount} variant="dictionary" />
              )}
            </div>

            <Button
              variant="ghost"
              size="icon"
              className="size-[52px]"
              aria-label={t("unit.vocabTable.askBuddy", "Ask Learn Buddy")}
              title={t("unit.vocabTable.askBuddy", "Ask Learn Buddy")}
              onClick={() =>
                openBuddyModal(
                  t("buddy.prefill.explainWordCases", { word: row.serbian }),
                  row.unitNumber
                )
              }
            >
              <BrainMark className="h-[27px] w-[34px] md:h-[39px] md:w-[48px]" />
            </Button>
          </div>
        );
      })}
    </div>
  );
}

