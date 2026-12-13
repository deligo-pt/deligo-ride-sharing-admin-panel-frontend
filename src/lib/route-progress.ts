/**
 * Starts the pink progress bar at the top (design_plan.md X4). `<RouteProgress>`
 * listens; it starts the bar by itself for link clicks, and our `useRouter`
 * (i18n/navigation.ts) calls this for `router.push` / `router.replace`.
 * Ignored when the target is the page already shown.
 */
import { routing } from "@/i18n/routing";

export const ROUTE_PROGRESS_EVENT = "ride-admin:route-progress";

/** "/en/drivers" and "/drivers" are the same page (router hrefs are unprefixed). */
const withoutLocale = (path: string) => {
  const [, first, ...rest] = path.split("/");
  return (routing.locales as readonly string[]).includes(first ?? "") ? `/${rest.join("/")}` : path;
};

export function startRouteProgress(href?: string) {
  if (typeof window === "undefined") return;
  if (href !== undefined) {
    const target = new URL(href, window.location.href);
    if (target.origin !== window.location.origin) return;
    const samePath =
      target.pathname === window.location.pathname ||
      target.pathname === withoutLocale(window.location.pathname);
    if (samePath && target.search === window.location.search) return;
  }
  window.dispatchEvent(new Event(ROUTE_PROGRESS_EVENT));
}
