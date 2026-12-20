"use client";

import { useTranslations } from "next-intl";
import { PageBanner } from "@/components/page/page-banner";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { Ago } from "./ago";

/*
 * The Live page's banner and skeleton in a file of their own, so the route's
 * loading screen shows them without waiting for the map and list code
 * (design_plan.md X7 finding).
 */

export function LiveSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[68px]" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <Skeleton className="h-[32rem]" />
        <Skeleton className="h-[32rem]" />
      </div>
    </div>
  );
}

/** Slim pink banner with the "Updated … ago" pulse; before the first data it says "Loading…". */
export function LiveBanner({ at, isError = false }: { at?: string; isError?: boolean }) {
  const t = useTranslations("live");
  const common = useTranslations("common");
  // Slim banner: the map needs the room. The "updated" pulse sits on the right.
  return (
    <PageBanner
      compact
      title={t("title")}
      subtitle={t("subtitle")}
      action={
        <p
          className="flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-medium text-white"
          aria-live="off"
          data-testid="live-updated"
        >
          <span className="relative flex size-2">
            <span
              className={cn(
                "absolute inline-flex size-full animate-ping rounded-full opacity-60",
                isError ? "bg-warning" : "bg-white",
              )}
            />
            <span
              className={cn(
                "relative inline-flex size-2 rounded-full",
                isError ? "bg-warning" : "bg-white",
              )}
            />
          </span>
          {at ? (
            <>
              {t("updated")} <Ago iso={at} />
            </>
          ) : (
            common("loading")
          )}
        </p>
      }
    />
  );
}
