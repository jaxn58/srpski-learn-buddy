/**
 * Display-only formatting for structured vocabulary notes.
 *
 * Stored notes keep canonical markers (`AlsoMeaning:`, `Gender:`, `Chunk:`,
 * `Auch:`, `Bedeutet auch:`, ...). The UI must not show those raw keys.
 * Quiz grading stays in vocabQuizAnswer.ts and is not used here.
 */

export const VOCAB_NOTE_MARKER_IDS = [
  "alsoMeaning",
  "context",
  "usage",
  "gender",
  "chunk",
  "knownFrom",
  "montenegro",
] as const;

export type VocabNoteMarkerId = (typeof VOCAB_NOTE_MARKER_IDS)[number];

export type VocabNoteSegment =
  | { kind: "text"; text: string }
  | { kind: "marker"; marker: VocabNoteMarkerId; value: string };

const MARKER_ALIASES: Array<{ marker: VocabNoteMarkerId; labels: string[] }> = [
  { marker: "alsoMeaning", labels: ["AlsoMeaning", "Bedeutet auch", "Auch"] },
  { marker: "context", labels: ["Context", "Kontext"] },
  { marker: "usage", labels: ["Usage"] },
  { marker: "gender", labels: ["Gender", "Geschlecht", "Genus"] },
  { marker: "chunk", labels: ["Chunk", "Feste Wendung"] },
  { marker: "knownFrom", labels: ["KnownFrom"] },
  { marker: "montenegro", labels: ["In Montenegro", "Montenegro"] },
];

const LABEL_TO_MARKER = new Map<string, VocabNoteMarkerId>();
for (const entry of MARKER_ALIASES) {
  for (const label of entry.labels) {
    LABEL_TO_MARKER.set(label.toLowerCase(), entry.marker);
  }
}

const MARKER_LABEL_SOURCE = MARKER_ALIASES.flatMap((entry) => entry.labels)
  .slice()
  .sort((a, b) => b.length - a.length)
  .map((label) => label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
  .join("|");

const MARKER_AT_BOUNDARY = new RegExp(
  `(^|[\\n;,]\\s*|\\.\\s+)(${MARKER_LABEL_SOURCE})\\s*:`,
  "gi",
);

export const VOCAB_NOTE_I18N_KEYS: Record<VocabNoteMarkerId, string> = {
  alsoMeaning: "vocab.note.alsoMeaning",
  context: "vocab.note.context",
  usage: "vocab.note.usage",
  gender: "vocab.note.gender",
  chunk: "vocab.note.chunk",
  knownFrom: "vocab.note.knownFrom",
  montenegro: "vocab.note.montenegro",
};

function normalizeNote(note: string): string {
  return note.replace(/\r\n/g, "\n").trim();
}

function pushText(segments: VocabNoteSegment[], raw: string) {
  const text = raw.replace(/\s+/g, " ").trim();
  if (!text || /^[.;,]+$/.test(text)) return;
  segments.push({ kind: "text", text });
}

function pushMarker(
  segments: VocabNoteSegment[],
  marker: VocabNoteMarkerId,
  rawValue: string,
) {
  const value = rawValue.replace(/\s+/g, " ").trim().replace(/[;,]+$/g, "").trim();
  if (value) segments.push({ kind: "marker", marker, value });
}

export function parseVocabNote(note: string | null | undefined): VocabNoteSegment[] {
  if (!note) return [];
  const source = normalizeNote(note);
  if (!source) return [];

  const matches = Array.from(source.matchAll(MARKER_AT_BOUNDARY));
  if (matches.length === 0) {
    return [{ kind: "text", text: source.replace(/\s+/g, " ").trim() }];
  }

  const segments: VocabNoteSegment[] = [];
  let cursor = 0;

  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    const boundary = match[1] ?? "";
    const label = match[2] ?? "";
    const marker = LABEL_TO_MARKER.get(label.toLowerCase());
    const matchIndex = match.index ?? 0;
    const markerStart = matchIndex + boundary.length;
    const valueStart = matchIndex + match[0].length;
    const next = matches[i + 1];
    const valueEnd = next
      ? (next.index ?? source.length) + (next[1]?.length ?? 0)
      : source.length;

    if (!marker) continue;

    pushText(segments, source.slice(cursor, markerStart));
    pushMarker(segments, marker, source.slice(valueStart, valueEnd));
    cursor = valueEnd;
  }

  pushText(segments, source.slice(cursor));
  return segments;
}

export function formatVocabNoteLines(
  note: string | null | undefined,
  translate: (key: string, options: { value: string }) => string,
): string[] {
  return parseVocabNote(note).map((segment) => {
    if (segment.kind === "text") return segment.text;
    return translate(VOCAB_NOTE_I18N_KEYS[segment.marker], { value: segment.value });
  });
}

export function formatVocabNoteInline(
  note: string | null | undefined,
  translate: (key: string, options: { value: string }) => string,
): string {
  return formatVocabNoteLines(note, translate).join(" ");
}
