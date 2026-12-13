import { useMemo } from "react";
import { createNavigation } from "next-intl/navigation";
import { startRouteProgress } from "@/lib/route-progress";
import { routing } from "./routing";

/**
 * Locale-aware replacements for next/link and next/navigation — always import
 * these (ESLint blocks the Next originals). Hrefs stay unprefixed: "/rides".
 */
const navigation = createNavigation(routing);

export const { Link, redirect, usePathname, getPathname } = navigation;

/**
 * next-intl's router, plus the top progress bar (design_plan.md X4) on
 * `push` / `replace` — row clicks, search results, redirects after a form.
 */
export function useRouter(): ReturnType<typeof navigation.useRouter> {
  const router = navigation.useRouter();
  return useMemo(
    () => ({
      ...router,
      push: (...args: Parameters<typeof router.push>) => {
        startRouteProgress(typeof args[0] === "string" ? args[0] : undefined);
        router.push(...args);
      },
      replace: (...args: Parameters<typeof router.replace>) => {
        startRouteProgress(typeof args[0] === "string" ? args[0] : undefined);
        router.replace(...args);
      },
    }),
    [router],
  );
}
