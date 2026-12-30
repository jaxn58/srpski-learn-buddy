import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "../../../public/locales/en/translation.json";
import de from "../../../public/locales/de/translation.json";
import { MasteryIndicator, MistakesIndicator } from "./VocabularyDictionaryIndicators";

// The app loads translations over HTTP at runtime. Tests read the same JSON
// files directly so the rendered text is exactly what ships.
const testI18n = i18n.createInstance();
void testI18n.use(initReactI18next).init({
  lng: "en",
  fallbackLng: "en",
  resources: {
    en: { translation: en },
    de: { translation: de },
  },
  interpolation: { escapeValue: false },
});

const TOOLTIP_EN = "Answer correctly 3 times to master this word/question";
const TOOLTIP_DE = "Beantworte 3 Mal richtig, um dieses Wort bzw. diese Frage zu meistern";

function renderIndicator(
  correctCount: number,
  language: "en" | "de",
  variant: "default" | "dictionary" = "default",
) {
  void testI18n.changeLanguage(language);
  return render(
    <MasteryIndicator
      correctCount={correctCount}
      mastered={correctCount >= 3}
      variant={variant}
    />,
  );
}

describe("MasteryIndicator", () => {
  it.each([
    ["en", TOOLTIP_EN],
    ["de", TOOLTIP_DE],
  ] as const)("shows 0/3 in a neutral pill without a mark (%s)", async (language, tooltip) => {
    const { container } = renderIndicator(0, language);

    const badge = screen.getByText("0/3");
    expect(badge.className).toContain("text-[20px]");
    expect(badge.className).toContain("tabular-nums");
    expect(badge.className).not.toContain("rounded-full");
    expect(container.querySelector("svg")).toBeNull();

    fireEvent.focus(badge);
    expect((await screen.findByRole("tooltip")).textContent).toContain(tooltip);
  });

  it.each([
    ["en", TOOLTIP_EN],
    ["de", TOOLTIP_DE],
  ] as const)("shows 1/3 as in progress (%s)", async (language, tooltip) => {
    const { container } = renderIndicator(1, language);

    const badge = screen.getByText("1/3");
    expect(badge.className).toContain("text-[20px]");
    expect(badge.className).toContain("tabular-nums");
    expect(container.querySelector("svg")).toBeNull();

    fireEvent.focus(badge);
    expect((await screen.findByRole("tooltip")).textContent).toContain(tooltip);
  });

  it.each([
    ["en", "Mastered", TOOLTIP_EN],
    ["de", "Gemeistert", TOOLTIP_DE],
  ] as const)("shows mastered with a star at 3 (%s)", async (language, label, tooltip) => {
    const { container } = renderIndicator(3, language);

    const badge = screen.getByText(label);
    expect(badge.className).toContain("text-[20px]");
    expect(badge.className).toContain("font-bold");
    expect(container.querySelector("svg")).toBeNull();

    fireEvent.focus(badge);
    expect((await screen.findByRole("tooltip")).textContent).toContain(tooltip);
  });
});

describe("MasteryIndicator dictionary", () => {
  it.each([
    ["en", "Not started", TOOLTIP_EN],
    ["de", "Nicht begonnen", TOOLTIP_DE],
  ] as const)("shows three open dots and not-started at 0 (%s)", async (language, label, tooltip) => {
    const { container } = renderIndicator(0, language, "dictionary");

    const status = screen.getByText(label);
    expect(status.className).toContain("text-[13px]");
    expect(status.className).toContain("font-semibold");
    expect(status.className).toContain("text-[color:var(--ink-soft)]");
    const dots = container.querySelectorAll(".size-2.rounded-full");
    expect(dots).toHaveLength(3);
    expect([...dots].every((dot) => dot.className.includes("bg-[color:var(--line)]"))).toBe(true);
    expect(status.parentElement?.className).toContain("items-start");
    expect(status.parentElement?.className).toContain("gap-1");
    expect(status.parentElement?.className).toContain("sm:items-center");
    expect(container.querySelector("svg")).toBeNull();

    fireEvent.focus(status);
    expect((await screen.findByRole("tooltip")).textContent).toContain(tooltip);
  });

  it.each([
    ["en", "1 of 3"],
    ["de", "1 von 3"],
  ] as const)("shows one reached dot and progress label (%s)", (language, label) => {
    const { container } = renderIndicator(1, language, "dictionary");

    const status = screen.getByText(label);
    expect(status.className).toContain("text-[13px]");
    expect(status.className).toContain("font-semibold");
    const dots = [...container.querySelectorAll(".size-2.rounded-full")];
    expect(dots).toHaveLength(3);
    expect(dots[0]?.className).toContain("bg-[color:var(--green)]");
    expect(dots[1]?.className).toContain("bg-[color:var(--line)]");
    expect(dots[2]?.className).toContain("bg-[color:var(--line)]");
  });

  it.each([
    ["en", "Mastered", TOOLTIP_EN],
    ["de", "Gemeistert", TOOLTIP_DE],
  ] as const)("shows a quiet mastered badge at 3 (%s)", async (language, label, tooltip) => {
    const { container } = renderIndicator(3, language, "dictionary");

    const badge = screen.getByText(label);
    expect(badge.className).toContain("text-[13px]");
    expect(badge.className).toContain("font-semibold");
    expect(badge.className).toContain("rounded-[var(--radius-pill)]");
    expect(badge.className).toContain("border-[color:var(--green)]");
    expect(badge.className).toContain("text-[color:var(--green)]");
    expect(badge.className).not.toContain("text-[20px]");
    expect(container.querySelector("svg")).not.toBeNull();

    fireEvent.focus(badge);
    expect((await screen.findByRole("tooltip")).textContent).toContain(tooltip);
  });
});

describe("MistakesIndicator dictionary", () => {
  it("renders nothing at 0 mistakes", () => {
    const { container } = render(
      <MistakesIndicator count={0} variant="dictionary" />,
    );
    expect(container.textContent).toBe("");
  });

  it("shows the count in a quiet red badge", () => {
    render(<MistakesIndicator count={2} variant="dictionary" />);
    const badge = screen.getByText("2");
    expect(badge.className).toContain("text-[13px]");
    expect(badge.className).toContain("font-semibold");
    expect(badge.className).toContain("rounded-[var(--radius-pill)]");
    expect(badge.className).toContain("border-[color:var(--red-deep)]");
    expect(badge.className).toContain("text-[color:var(--red-deep)]");
  });
});
