import { describe, expect, it } from "vitest";
import { profileTabFromLocation, profileTabHref } from "./profileTabs";

describe("profileTabFromLocation", () => {
  it("defaults to My stuff", () => {
    expect(profileTabFromLocation("/profile", "")).toBe("stuff");
    expect(profileTabFromLocation("/profile", "tab=stuff")).toBe("stuff");
    expect(profileTabFromLocation("/profile", "?section=chats")).toBe("stuff");
  });

  it("reads plan and settings from the query string", () => {
    expect(profileTabFromLocation("/profile", "tab=plan")).toBe("plan");
    expect(profileTabFromLocation("/profile", "?tab=settings")).toBe("settings");
  });

  it("opens Plan and Energy for the subscription path", () => {
    expect(profileTabFromLocation("/subscription", "")).toBe("plan");
  });

  it("builds stable profile tab links", () => {
    expect(profileTabHref("stuff")).toBe("/profile");
    expect(profileTabHref("plan")).toBe("/profile?tab=plan");
    expect(profileTabHref("settings")).toBe("/profile?tab=settings");
  });
});
