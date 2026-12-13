import { Skeleton } from "@/components/ui/skeleton";

/**
 * Placeholder in the shape of food's detail page (design_plan.md X6b): back
 * link, one card with the pink header and round photo, then sections. Plain
 * markup, so both the route skeleton and in-page loading use it.
 */
export function DetailShape() {
  return (
    <div className="flex flex-col gap-4" aria-hidden>
      <Skeleton className="h-5 w-40" />
      <div className="overflow-clip rounded-2xl bg-gray-50 shadow-lg">
        <div className="flex animate-pulse items-center gap-4 bg-brand-gradient p-6 opacity-70">
          <div className="size-20 shrink-0 rounded-full bg-white/30" />
          <div className="flex flex-col gap-2">
            <div className="h-6 w-48 rounded bg-white/40" />
            <div className="h-4 w-64 rounded bg-white/30" />
          </div>
        </div>
        <div className="flex flex-col gap-6 p-4 sm:p-6">
          {[0, 1, 2].map((section) => (
            <div key={section} className="flex flex-col gap-4 rounded-lg bg-white p-4 shadow-md">
              <Skeleton className="h-5 w-44" />
              <div className="grid gap-4 sm:grid-cols-2">
                {Array.from({ length: 4 }, (_, i) => (
                  <div key={i} className="flex flex-col gap-1.5">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-4 w-36" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
