import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { parseMarkdownToUnitPackage } from "../markdownParser/parser";
import { autofixUnitPackage } from "./autofix";
import { UnitPackageSchema, validateUnitPackageDeep } from "./schema";

/**
 * Repo unit packages under New Content/jsons must stay importable.
 * The markdown sources carry the answer keys; the JSON files must keep those
 * answers so CI (`pnpm validate:content`) cannot go red on unrelated PRs.
 */

const REPO_ROOT = path.resolve(import.meta.dirname, "../..");
const JSON_DIR = path.join(REPO_ROOT, "New Content", "jsons");

const UNIT_PACKAGES: Array<{ json: string; markdown: string }> = [
  {
    json: path.join(JSON_DIR, "Unit-1-First-Words-v7.json"),
    markdown: path.join(REPO_ROOT, "New Content", "learn-with.me-main", "Unit-1-First-Words-v7.md"),
  },
  {
    json: path.join(JSON_DIR, "Unit-7-Going-Out-with-Friends-v1.json"),
    markdown: path.join(JSON_DIR, "Unit-7-Going-Out-with-Friends-v1.md"),
  },
];

function loadJson(filePath: string): unknown {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

describe("repo unit packages", () => {
  it("validates every committed unit JSON package after autofix", () => {
    for (const entry of UNIT_PACKAGES) {
      const parsed = UnitPackageSchema.safeParse(loadJson(entry.json));
      expect(parsed.success, entry.json).toBe(true);
      if (!parsed.success) continue;
      const { fixed } = autofixUnitPackage(parsed.data);
      const errors = validateUnitPackageDeep(fixed).filter((issue) => issue.level === "error");
      expect(errors, entry.json).toEqual([]);
    }
  });

  it("keeps exercise answers aligned with the markdown answer keys", () => {
    for (const entry of UNIT_PACKAGES) {
      const pkg = UnitPackageSchema.parse(loadJson(entry.json));
      const parsed = parseMarkdownToUnitPackage(fs.readFileSync(entry.markdown, "utf8"));
      const sourceByOrder = new Map(
        parsed.exercises.en.flatMap((cat) => cat.questions.map((q) => [q.order, q] as const)),
      );

      for (const cat of pkg.exercises.en) {
        for (const q of cat.questions) {
          const src = sourceByOrder.get(q.order);
          expect(src, `${entry.json} order ${q.order}`).toBeDefined();
          if (!src) continue;

          expect(String(q.correctAnswer || "").trim().length, q.questionId).toBeGreaterThan(0);

          const sourceAnswer = String(src.correctAnswer || "").trim();
          const stored = [q.correctAnswer, ...(q.acceptableAlternatives ?? [])]
            .map((part) => String(part || "").trim())
            .filter(Boolean);
          const sourceParts = sourceAnswer.split(" / ").map((part) => part.trim()).filter(Boolean);
          const uniqueSource = Array.from(new Set(sourceParts));

          if (q.questionType === "multipleChoice") {
            expect(q.options ?? [], q.questionId).toEqual(src.options ?? []);
            expect(q.correctAnswer, q.questionId).toBe(src.correctAnswer);
          } else if (uniqueSource.length > 1 && q.question.trim().toLowerCase() !== "yes / no") {
            expect(stored, q.questionId).toEqual(uniqueSource);
          } else {
            expect(q.correctAnswer, q.questionId).toBe(
              uniqueSource.length === 1 ? uniqueSource[0] : sourceAnswer,
            );
          }
        }
      }
    }
  });

  it("parses the markdown sources with non-empty answers for every exercise", () => {
    for (const entry of UNIT_PACKAGES) {
      const parsed = parseMarkdownToUnitPackage(fs.readFileSync(entry.markdown, "utf8"));
      for (const cat of parsed.exercises.en) {
        for (const q of cat.questions) {
          expect(String(q.correctAnswer || "").trim().length, `${entry.markdown} ${q.questionId}`).toBeGreaterThan(0);
        }
      }
    }
  });
});
