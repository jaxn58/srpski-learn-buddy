export type PrimaryNavId = "home" | "learn" | "vocabulary" | "aiBuddy" | "progress";

export type PrimaryNavRequirement = "home" | "learning" | "buddy" | "progress";

export type PrimaryNavItem = {
  id: PrimaryNavId;
  href: string;
  labelKey: string;
  requires: PrimaryNavRequirement;
  match: (location: string) => boolean;
};

export const PRIMARY_NAV_ITEMS: readonly PrimaryNavItem[] = [
  {
    id: "home",
    href: "/dashboard",
    labelKey: "sidebar.home",
    requires: "home",
    match: (location) => location === "/dashboard",
  },
  {
    id: "learn",
    href: "/units",
    labelKey: "sidebar.learn",
    requires: "learning",
    match: (location) =>
      location === "/units" ||
      location === "/learn" ||
      location.startsWith("/unit/"),
  },
  {
    id: "vocabulary",
    href: "/vocabulary",
    labelKey: "sidebar.vocabulary",
    requires: "learning",
    match: (location) =>
      location === "/vocabulary" ||
      location === "/vocabulary-quiz" ||
      location.startsWith("/vocabulary/"),
  },
  {
    id: "aiBuddy",
    href: "/chat",
    labelKey: "sidebar.aiBuddy",
    requires: "buddy",
    match: (location) =>
      location === "/chat" ||
      location.startsWith("/chat/") ||
      location === "/library" ||
      location.startsWith("/library"),
  },
  {
    id: "progress",
    href: "/progress",
    labelKey: "sidebar.progress",
    requires: "progress",
    match: (location) => location === "/progress",
  },
];

export type PrimaryNavAccess = {
  isBuddyOnly: boolean;
  showLearning: boolean;
  showBuddy: boolean;
};

export function isPrimaryNavItemVisible(
  item: PrimaryNavItem,
  access: PrimaryNavAccess
): boolean {
  if (item.requires === "home") return !access.isBuddyOnly;
  if (item.requires === "learning" || item.requires === "progress") {
    return access.showLearning;
  }
  return access.showBuddy;
}

export function visiblePrimaryNavItems(access: PrimaryNavAccess): PrimaryNavItem[] {
  return PRIMARY_NAV_ITEMS.filter((item) => isPrimaryNavItemVisible(item, access));
}

export function isPrimaryNavItemActive(item: PrimaryNavItem, location: string): boolean {
  return item.match(location);
}
