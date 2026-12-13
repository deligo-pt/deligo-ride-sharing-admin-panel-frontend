import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { DetailShape } from "./detail-shape";

/**
 * Page-shaped loaders for each route's `loading.tsx` (design_plan.md X4).
 * Next shows them the instant a link is clicked — before the server answers —
 * so a page never "freezes" the way Deligo Food's do. Server components: no JS.
 */

async function Frame({ children, className }: { children: React.ReactNode; className?: string }) {
  const t = await getTranslations("common");
  return (
    <div
      role="status"
      aria-live="polite"
      data-page-skeleton
      className={cn("flex flex-col gap-5", className)}
    >
      <span className="sr-only">{t("loading")}</span>
      {children}
    </div>
  );
}

function TitleBlock() {
  return (
    <div className="flex flex-col gap-2" aria-hidden>
      <Skeleton className="h-9 w-64 max-w-full" />
      <Skeleton className="h-4 w-96 max-w-full" />
    </div>
  );
}

function TableCard({ rows = 10 }: { rows?: number }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-card shadow-md ring-1 ring-black/5" aria-hidden>
      <div className="flex h-12 items-center gap-6 border-b px-4">
        <Skeleton className="h-3.5 w-6 bg-accent" />
        {[40, 28, 24, 20, 16].map((w, i) => (
          <Skeleton key={i} className="h-3.5 bg-accent" style={{ width: `${w * 4}px` }} />
        ))}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex h-12 items-center gap-6 border-b px-4 last:border-0">
          <Skeleton className="h-3.5 w-6" />
          <Skeleton className="h-3.5 w-40" />
          <Skeleton className="h-3.5 flex-1" />
          <Skeleton className="hidden h-3.5 flex-1 sm:block" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
      ))}
      <div className="flex h-14 items-center justify-between border-t px-4">
        <Skeleton className="h-4 w-24" />
        <div className="flex gap-1">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className={cn("size-9 rounded-lg", i === 0 && "bg-brand-200")} />
          ))}
        </div>
        <Skeleton className="hidden h-9 w-28 rounded-lg sm:block" />
      </div>
    </div>
  );
}

/** Title, filter row, table card with pagination. The default for every list page. */
export async function ListPageSkeleton() {
  return (
    <Frame>
      <TitleBlock />
      <div className="flex flex-wrap gap-2" aria-hidden>
        <Skeleton className="h-9 w-72 max-w-full rounded-lg" />
        <Skeleton className="h-9 w-28 rounded-lg" />
        <Skeleton className="h-9 w-28 rounded-lg" />
        <Skeleton className="h-9 w-28 rounded-lg" />
      </div>
      <TableCard />
    </Frame>
  );
}

/** Back link, pink banner, info cards — like `DetailHeader` + section cards. */
export async function DetailPageSkeleton() {
  return (
    <Frame>
      <DetailShape />
    </Frame>
  );
}

/** Title, period row, rows of figure cards, a chart. */
export async function DashboardSkeleton() {
  return (
    <Frame>
      <TitleBlock />
      <Skeleton className="h-8 w-60 rounded-lg" aria-hidden />
      {[4, 5, 4].map((count, row) => (
        <div key={row} className="flex flex-col gap-3" aria-hidden>
          <Skeleton className="h-4 w-32" />
          <div
            className={cn(
              "grid gap-4 sm:grid-cols-2",
              count === 5 ? "xl:grid-cols-5" : "xl:grid-cols-4",
            )}
          >
            {Array.from({ length: count }, (_, i) => (
              <div
                key={i}
                className="flex h-36 flex-col gap-4 rounded-2xl bg-card p-4 shadow-md ring-1 ring-black/5"
              >
                <div className="flex justify-between">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="size-8 rounded-lg bg-accent" />
                </div>
                <Skeleton className="h-8 w-20" />
                <Skeleton className="h-3 w-32" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </Frame>
  );
}

/** Title and a big map area (Live Driver Tracking). */
export async function MapPageSkeleton() {
  return (
    <Frame>
      <TitleBlock />
      <Skeleton className="h-[70svh] rounded-2xl" aria-hidden />
    </Frame>
  );
}
