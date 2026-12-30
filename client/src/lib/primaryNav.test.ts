import { describe, expect, it } from "vitest";
import {
  PRIMARY_NAV_ITEMS,
  isPrimaryNavItemActive,
  visiblePrimaryNavItems,
} from "./primaryNav";

describe("primary nav", () => {
  it("exposes the five learner destinations on the existing URLs", () => {
    expect(PRIMARY_NAV_ITEMS.map((item) => [item.id, item.href, item.labelKey])).toEqual([
      ["home", "/dashboard", "sidebar.home"],
      ["learn", "/units", "sidebar.learn"],
      ["vocabulary", "/vocabulary", "sidebar.vocabulary"],
      ["aiBuddy", "/chat", "sidebar.aiBuddy"],
      ["progress", "/progress", "sidebar.progress"],
    ]);
  });

  it("marks Learn active on a unit page and AI Buddy active on library URLs", () => {
    const learn = PRIMARY_NAV_ITEMS.find((item) => item.id === "learn")!;
    const buddy = PRIMARY_NAV_ITEMS.find((item) => item.id === "aiBuddy")!;
    const home = PRIMARY_NAV_ITEMS.find((item) => item.id === "home")!;

    expect(isPrimaryNavItemActive(learn, "/unit/3")).toBe(true);
    expect(isPrimaryNavItemActive(learn, "/units")).toBe(true);
    expect(isPrimaryNavItemActive(learn, "/learn")).toBe(true);
    expect(isPrimaryNavItemActive(buddy, "/library")).toBe(true);
    expect(isPrimaryNavItemActive(buddy, "/library/documents")).toBe(true);
    expect(isPrimaryNavItemActive(home, "/dashboard")).toBe(true);
    expect(isPrimaryNavItemActive(home, "/units")).toBe(false);
  });

  it("hides learning destinations for a buddy-only plan", () => {
    const visible = visiblePrimaryNavItems({
      isBuddyOnly: true,
      showLearning: false,
      showBuddy: true,
    });
    expect(visible.map((item) => item.id)).toEqual(["aiBuddy"]);
  });
});
