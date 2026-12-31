import { useTranslation } from "react-i18next";
import { formatVocabNoteInline, formatVocabNoteLines } from "@/lib/formatVocabNote";

export function VocabNoteText({
  note,
  language,
  className,
  inline = false,
}: {
  note: string;
  language?: string;
  className?: string;
  inline?: boolean;
}) {
  const { t: tUi } = useTranslation();
  const lng = language === "de" ? "de" : language === "en" ? "en" : undefined;
  const translate = (key: string, options: { value: string }) =>
    tUi(key, {
      ...(lng ? { lng } : {}),
      value: options.value,
    });

  if (inline) {
    const text = formatVocabNoteInline(note, translate);
    if (!text) return null;
    return <span className={className}>{text}</span>;
  }

  const lines = formatVocabNoteLines(note, translate);
  if (!lines.length) return null;

  return (
    <div className={className}>
      {lines.map((line, index) => (
        <div key={`${index}-${line}`}>{line}</div>
      ))}
    </div>
  );
}
