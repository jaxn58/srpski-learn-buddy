export type ProfileTab = "stuff" | "plan" | "settings";

export function profileTabFromLocation(pathname: string, search: string): ProfileTab {
  if (pathname === "/subscription" || pathname.startsWith("/subscription/")) {
    return "plan";
  }
  const tab = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search).get("tab");
  if (tab === "plan" || tab === "settings") return tab;
  return "stuff";
}

export function profileTabHref(tab: ProfileTab): string {
  if (tab === "plan") return "/profile?tab=plan";
  if (tab === "settings") return "/profile?tab=settings";
  return "/profile";
}
