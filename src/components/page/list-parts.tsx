"use client";

import { useState } from "react";
import { MoreVertical, RotateCw, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Pagination } from "@/components/data/pagination";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useSearchParams } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { findActiveNavKey } from "@/config/nav";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Deligo Food's list page parts (design_plan.md X5), for the live lists that
 * filter in the browser: banner → toolbar → table card → pagination.
 */

/** Food's toolbar: search + Refresh on the left, filters on the right. */
export function ListToolbar({
  search,
  onSearch,
  placeholder,
  onRefresh,
  refreshing = false,
  filters,
  hasFilters = false,
  onClear,
}: {
  /** Leave the three search props out when the API can't search this list. */
  search?: string;
  onSearch?: (value: string) => void;
  placeholder?: string;
  onRefresh?: () => void;
  refreshing?: boolean;
  filters?: React.ReactNode;
  hasFilters?: boolean;
  onClear?: () => void;
}) {
  const t = useTranslations("common");
  return (
    <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex gap-2">
        {onSearch && (
          <div className="relative min-w-0 flex-1 sm:w-80 sm:flex-none">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              value={search ?? ""}
              onChange={(e) => onSearch(e.target.value)}
              placeholder={placeholder}
              aria-label={placeholder}
              className="pl-9"
            />
          </div>
        )}
        {onRefresh && (
          <Button variant="outline" onClick={onRefresh} disabled={refreshing}>
            <RotateCw aria-hidden className={cn(refreshing && "animate-spin")} />
            <span className="max-sm:sr-only">{t("refresh")}</span>
          </Button>
        )}
      </div>
      {(filters || hasFilters) && (
        <div className="flex flex-wrap items-center gap-2">
          {hasFilters && onClear && (
            <Button variant="ghost" size="sm" onClick={onClear} className="text-primary">
              <X aria-hidden />
              {t("clearFilters")}
            </Button>
          )}
          {filters}
        </div>
      )}
    </div>
  );
}

/** The white table card; `caption` is a small grey line on top ("12 of 46"). */
export function ListCard({
  caption,
  children,
  footer,
}: {
  caption?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-2xl bg-card shadow-md ring-1 ring-black/5">
      {caption && (
        <p className="px-4 pt-3 text-sm text-muted-foreground tabular-nums sm:px-6">{caption}</p>
      )}
      <div className="px-2 pb-2 sm:px-4">{children}</div>
      {footer}
    </div>
  );
}

/** Food's ⋮ row menu: "View details" first, then the row's own actions. */
export function RowMenu({
  viewHref,
  label,
  children,
}: {
  viewHref?: `/${string}`;
  label: string;
  children?: React.ReactNode;
}) {
  const t = useTranslations("common");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8" aria-label={label}>
          <MoreVertical aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        {viewHref && (
          <DropdownMenuItem asChild>
            <Link href={viewHref}>{t("viewDetails")}</Link>
          </DropdownMenuItem>
        )}
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export const CLIENT_PAGE_SIZES = [10, 20, 50] as const;

/**
 * Paging for lists that hold every row in the browser. `pageOf` cuts the
 * current page; `footer` is food's pagination, or nothing for a single page
 * of the smallest size. Change `resetKey` (filters, search) to go to page 1.
 */
export function useClientPaging(total: number, resetKey: string) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState<number>(10);
  // Back to page 1 when the filters change (state adjusted during render).
  const [seenKey, setSeenKey] = useState(resetKey);
  if (resetKey !== seenKey) {
    setSeenKey(resetKey);
    setPage(1);
  }
  const pages = Math.max(1, Math.ceil(total / size));
  const current = Math.min(page, pages);
  return {
    page: current,
    setPage,
    pageOf: <T,>(items: T[]) => items.slice((current - 1) * size, current * size),
    /** Row number across pages, for the "#" column. */
    number: (index: number) => (current - 1) * size + index + 1,
    footer:
      total > CLIENT_PAGE_SIZES[0] ? (
        <Pagination
          page={current}
          pageSize={size}
          total={total}
          onPageChange={setPage}
          onPageSizeChange={(next) => {
            setSize(next);
            setPage(1);
          }}
          sizes={CLIENT_PAGE_SIZES}
        />
      ) : null,
  };
}

/** Rows-shaped placeholder while a live list loads. */
export function TableRowsSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="flex flex-col" aria-hidden>
      <div className="flex h-11 items-center gap-6 border-b px-3">
        {[6, 40, 24, 20, 20].map((w, i) => (
          <Skeleton key={i} className="h-3.5 bg-accent" style={{ width: `${w * 4}px` }} />
        ))}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex h-14 items-center gap-6 border-b px-3 last:border-0">
          <Skeleton className="h-3.5 w-6" />
          <div className="flex w-48 flex-col gap-1.5">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-3 w-28" />
          </div>
          <Skeleton className="h-5 w-24 rounded-full" />
          <Skeleton className="h-5 w-24 rounded-full" />
          <Skeleton className="h-3.5 flex-1" />
        </div>
      ))}
    </div>
  );
}

/**
 * The menu wording of the current page, status link included — "Active
 * Drivers" on /drivers?account=ACTIVE — for the banner title, as on food.
 */
export function useMenuTitle(): string | undefined {
  const t = useTranslations("nav.menu");
  const pathname = usePathname();
  const params = useSearchParams();
  const key = findActiveNavKey(pathname, params);
  return key ? t(key) : undefined;
}
