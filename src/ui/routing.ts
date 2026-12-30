export const STYLEGUIDE_PATH = "/uistyleguide";
export function isPracticeLabPath(pathname: string) {
  const path = pathname.replace(/\/+$/, "") || "/";
  return path === "/practice-lab";
}
export const STYLEGUIDE_PREVIEW_QUERY = "preview";
export const STYLEGUIDE_PREVIEW_PARAM = "ui";

/**
 * Returns true when a pathname targets the standalone UI styleguide page, or
 * when the current URL carries the `?ui=preview` preview flag.
 */
export function isStyleguidePath(pathname: string, search = ""): boolean {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  if (normalized === STYLEGUIDE_PATH) {
    return true;
  }

  const params = new URLSearchParams(
    search.startsWith("?") ? search : `?${search}`,
  );
  return params.get(STYLEGUIDE_PREVIEW_PARAM) === STYLEGUIDE_PREVIEW_QUERY;
}

export function appRoute(pathname: string, search = "") {
  if (isStyleguidePath(pathname, search)) return "styleguide";
  if (pathname === "/") return "home";
  return isPracticeLabPath(pathname) ? "practice-lab" : "classic";
}
