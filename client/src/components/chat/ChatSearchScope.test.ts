import { describe, expect, it } from "vitest";
import { chatSearchScopeCaptionKey } from "./ChatSearchScope";
import de from "../../../public/locales/de/translation.json";
import en from "../../../public/locales/en/translation.json";

describe("chatSearchScopeCaptionKey", () => {
  it("uses the course-and-documents caption for scope both when documents are ready", () => {
    expect(chatSearchScopeCaptionKey("both", true)).toBe(
      "chat.searchScope.captionBothWithDocuments",
    );
  });

  it("uses the course-only caption for scope both when no documents are ready", () => {
    expect(chatSearchScopeCaptionKey("both", false)).toBe(
      "chat.searchScope.captionBothCourseOnly",
    );
  });

  it("uses dedicated captions for knowledge and documents scopes", () => {
    expect(chatSearchScopeCaptionKey("knowledge", true)).toBe(
      "chat.searchScope.captionKnowledge",
    );
    expect(chatSearchScopeCaptionKey("knowledge", false)).toBe(
      "chat.searchScope.captionKnowledge",
    );
    expect(chatSearchScopeCaptionKey("documents", true)).toBe(
      "chat.searchScope.captionDocuments",
    );
    expect(chatSearchScopeCaptionKey("documents", false)).toBe(
      "chat.searchScope.captionDocuments",
    );
  });

  it("returns no caption when the message has no search scope", () => {
    expect(chatSearchScopeCaptionKey(undefined, true)).toBeNull();
    expect(chatSearchScopeCaptionKey(undefined, false)).toBeNull();
  });

  it("keeps the menu labels Alles and Everything unchanged", () => {
    expect(de["chat.searchScope.both"]).toBe("Alles");
    expect(en["chat.searchScope.both"]).toBe("Everything");
  });

  it("ships the full caption sentences in German and English", () => {
    expect(de["chat.searchScope.captionBothWithDocuments"]).toBe(
      "Quelle: dein Kurs und deine Dokumente in My Library",
    );
    expect(de["chat.searchScope.captionBothCourseOnly"]).toBe("Quelle: dein Kurs");
    expect(de["chat.searchScope.captionKnowledge"]).toBe(
      "Quelle: nur die Lektionen deines Kurses",
    );
    expect(de["chat.searchScope.captionDocuments"]).toBe(
      "Quelle: nur deine Dokumente in My Library",
    );

    expect(en["chat.searchScope.captionBothWithDocuments"]).toBe(
      "Source: your course and your documents in My Library",
    );
    expect(en["chat.searchScope.captionBothCourseOnly"]).toBe("Source: your course");
    expect(en["chat.searchScope.captionKnowledge"]).toBe(
      "Source: only your course lessons",
    );
    expect(en["chat.searchScope.captionDocuments"]).toBe(
      "Source: only your documents in My Library",
    );
  });
});
