import { describe, expect, it } from "vitest";
import {
  currentModuleNumberForUnit,
  initialVisibleModuleCount,
  visibleModuleCount,
} from "./learnModuleVisibility";

const modules = [1, 2, 3, 4, 5];

describe("learn module visibility", () => {
  it("shows module 1 for a new learner", () => {
    expect(initialVisibleModuleCount(modules, 1)).toBe(1);
    expect(visibleModuleCount(modules, 1, 0, null)).toBe(1);
  });

  it("shows the current module and every module before it", () => {
    expect(initialVisibleModuleCount(modules, 3)).toBe(3);
  });

  it("reveals exactly one more module per extra step and stops at the last module", () => {
    expect(visibleModuleCount(modules, 1, 1, null)).toBe(2);
    expect(visibleModuleCount(modules, 1, 4, null)).toBe(5);
    expect(visibleModuleCount(modules, 1, 9, null)).toBe(5);
  });

  it("maps the current unit to its module and falls back to module 1", () => {
    const catalog = [
      { number: 1, unitNumbers: [1, 2] },
      { number: 2, unitNumbers: [3, 4] },
    ];
    expect(currentModuleNumberForUnit(catalog, 4)).toBe(2);
    expect(currentModuleNumberForUnit(catalog, 99)).toBe(1);
  });
});
