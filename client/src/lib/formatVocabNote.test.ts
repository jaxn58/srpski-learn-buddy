import { describe, expect, it } from "vitest";
import {
  formatVocabNoteInline,
  formatVocabNoteLines,
  parseVocabNote,
} from "./formatVocabNote";

const en = (key: string, options: { value: string }) => {
  const labels: Record<string, string> = {
    "vocab.note.alsoMeaning": "Also means: {{value}}",
    "vocab.note.context": "Context: {{value}}",
    "vocab.note.usage": "Usage: {{value}}",
    "vocab.note.gender": "Gender: {{value}}",
    "vocab.note.chunk": "Chunk: {{value}}",
    "vocab.note.knownFrom": "Known from: {{value}}",
    "vocab.note.montenegro": "In Montenegro: {{value}}",
  };
  return (labels[key] ?? key).replace("{{value}}", options.value);
};

const de = (key: string, options: { value: string }) => {
  const labels: Record<string, string> = {
    "vocab.note.alsoMeaning": "Bedeutet auch: {{value}}",
    "vocab.note.context": "Kontext: {{value}}",
    "vocab.note.usage": "Verwendung: {{value}}",
    "vocab.note.gender": "Geschlecht: {{value}}",
    "vocab.note.chunk": "Feste Wendung: {{value}}",
    "vocab.note.knownFrom": "Bekannt aus: {{value}}",
    "vocab.note.montenegro": "In Montenegro: {{value}}",
  };
  return (labels[key] ?? key).replace("{{value}}", options.value);
};

describe("parseVocabNote", () => {
  it("reads a single AlsoMeaning clause", () => {
    expect(parseVocabNote("AlsoMeaning: please")).toEqual([
      { kind: "marker", marker: "alsoMeaning", value: "please" },
    ]);
  });

  it("keeps a mixed context sentence and AlsoMeaning as separate segments", () => {
    expect(
      parseVocabNote(
        'Context: Used as a reply to "Hvala" or when offering something.\nAlsoMeaning: Please',
      ),
    ).toEqual([
      {
        kind: "marker",
        marker: "context",
        value: 'Used as a reply to "Hvala" or when offering something.',
      },
      { kind: "marker", marker: "alsoMeaning", value: "Please" },
    ]);
  });

  it("reads several AlsoMeaning clauses", () => {
    expect(
      parseVocabNote("AlsoMeaning: You're welcome; AlsoMeaning: Pardon?"),
    ).toEqual([
      { kind: "marker", marker: "alsoMeaning", value: "You're welcome" },
      { kind: "marker", marker: "alsoMeaning", value: "Pardon?" },
    ]);
  });

  it("does not treat ordinary prose as a marker", () => {
    expect(parseVocabNote("Also used as polite title: Mrs. Gender: feminine.")).toEqual([
      { kind: "text", text: "Also used as polite title: Mrs." },
      { kind: "marker", marker: "gender", value: "feminine." },
    ]);
  });

  it("reads German Also-equivalents and Montenegro lines", () => {
    expect(parseVocabNote("Auch: gern geschehen (als Antwort auf hvala).")).toEqual([
      {
        kind: "marker",
        marker: "alsoMeaning",
        value: "gern geschehen (als Antwort auf hvala).",
      },
    ]);
    expect(
      parseVocabNote("Feste Wendung: höfliche Redewendung.\nIn Montenegro: ne razumijem."),
    ).toEqual([
      { kind: "marker", marker: "chunk", value: "höfliche Redewendung." },
      { kind: "marker", marker: "montenegro", value: "ne razumijem." },
    ]);
  });

  it("leaves unstructured notes unchanged", () => {
    expect(parseVocabNote("Universal expression of gratitude.")).toEqual([
      { kind: "text", text: "Universal expression of gratitude." },
    ]);
  });
});

describe("formatVocabNoteLines", () => {
  it("renders AlsoMeaning as a readable English line", () => {
    expect(formatVocabNoteLines("AlsoMeaning: please", en)).toEqual([
      "Also means: please",
    ]);
    expect(formatVocabNoteInline("AlsoMeaning: please", en)).toBe("Also means: please");
    expect(formatVocabNoteInline("AlsoMeaning: please", en)).not.toContain("AlsoMeaning:");
  });

  it("renders AlsoMeaning as Bedeutet auch in German", () => {
    expect(formatVocabNoteLines("Auch: gern geschehen", de)).toEqual([
      "Bedeutet auch: gern geschehen",
    ]);
    expect(formatVocabNoteLines("Bedeutet auch: Bitte", de)).toEqual([
      "Bedeutet auch: Bitte",
    ]);
  });

  it("humanizes the other known CamelCase markers", () => {
    expect(formatVocabNoteLines("AlsoMeaning: Fine, KnownFrom: Unit 1", en)).toEqual([
      "Also means: Fine",
      "Known from: Unit 1",
    ]);
    expect(formatVocabNoteLines("KnownFrom: Unit 1", en)).toEqual([
      "Known from: Unit 1",
    ]);
  });

  it("keeps mixed notes readable without raw keys", () => {
    const lines = formatVocabNoteLines(
      'Context: Used as a reply to "Hvala".\nAlsoMeaning: Please',
      en,
    );
    expect(lines).toEqual([
      'Context: Used as a reply to "Hvala".',
      "Also means: Please",
    ]);
  });
});
