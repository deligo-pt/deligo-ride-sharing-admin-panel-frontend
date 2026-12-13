"use client";

import { useEffect, useState } from "react";
// The full path, locale included: a language switch is a navigation too.
// eslint-disable-next-line no-restricted-imports
import { usePathname, useSearchParams } from "next/navigation";
import { ROUTE_PROGRESS_EVENT, startRouteProgress } from "@/lib/route-progress";
import { cn } from "@/lib/utils";

/** Give up (and hide) if a navigation never lands. */
const GIVE_UP_MS = 15_000;

/**
 * The thin pink bar at the very top on every page change (design_plan.md X4):
 * it appears the moment a link is clicked, creeps towards the end while the
 * next page loads, then fills and fades when the address changes. Together
 * with each route's `loading.tsx` skeleton, the admin always sees a reaction
 * in well under 100 ms.
 */
export function RouteProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [phase, setPhase] = useState<"idle" | "loading" | "done">("idle");

  // A landed navigation (new path or query) finishes the bar.
  // State adjusted during render — React's documented alternative to an effect.
  const url = `${pathname}?${search}`;
  const [seenUrl, setSeenUrl] = useState(url);
  const [landed, setLanded] = useState(false);
  if (url !== seenUrl) {
    setSeenUrl(url);
    if (phase === "loading") setLanded(true);
  }

  useEffect(() => {
    const start = () => {
      setLanded(false);
      setPhase("loading");
    };
    // Same-tab clicks on internal links start the bar. Capture phase: Next's
    // <Link> cancels the browser's own navigation (preventDefault) and routes itself.
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      if (link.target && link.target !== "_self") return;
      if (link.hasAttribute("download")) return;
      startRouteProgress(link.href);
    };
    window.addEventListener(ROUTE_PROGRESS_EVENT, start);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener(ROUTE_PROGRESS_EVENT, start);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  // The address changes as soon as the page's loading skeleton shows; keep the
  // bar going until the skeleton gives way to the real page.
  useEffect(() => {
    if (!landed) return;
    const finish = () => {
      if (document.querySelector("[data-page-skeleton]")) return false;
      setLanded(false);
      setPhase("done");
      return true;
    };
    if (finish()) return;
    const observer = new MutationObserver(() => {
      if (finish()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [landed]);

  useEffect(() => {
    if (phase === "idle") return;
    const timer = window.setTimeout(
      () => setPhase(phase === "loading" ? "done" : "idle"),
      phase === "loading" ? GIVE_UP_MS : 350,
    );
    return () => window.clearTimeout(timer);
  }, [phase]);

  return (
    <div
      aria-hidden
      data-route-progress={phase}
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]"
    >
      <div
        className={cn(
          "h-full origin-left bg-brand-gradient shadow-[0_0_8px_var(--color-brand-400)]",
          phase === "idle" && "scale-x-0 opacity-0",
          phase === "loading" &&
            "animate-[route-progress_8s_cubic-bezier(0.1,0.7,0.2,1)_forwards] opacity-100",
          phase === "done" &&
            "scale-x-100 opacity-0 transition-[transform,opacity] duration-300 ease-out",
        )}
      />
    </div>
  );
}
