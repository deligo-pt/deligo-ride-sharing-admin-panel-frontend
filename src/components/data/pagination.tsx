"use client";

import { ChevronLeft, ChevronRight, Ellipsis } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { PAGE_SIZES } from "./use-list-state";

/**
 * Deligo Food's pagination (design_plan.md X3): "Page 1 of 17" on the left,
 * numbered pages with the current one in pink in the middle, "25 / page" on
 * the right. On phones the page numbers fold to ‹ current ›.
 */
export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  sizes = PAGE_SIZES,
  className,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  sizes?: readonly number[];
  className?: string;
}) {
  const t = useTranslations("data");
  const f = useFormat();
  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div
      className={cn(
        "text-dense flex flex-col items-center gap-3 border-t px-4 py-3 sm:flex-row sm:justify-between",
        className,
      )}
    >
      <p className="text-muted-foreground tabular-nums" aria-live="polite">
        {t.rich("pageOf", {
          page: f.number(page),
          pages: f.number(pages),
          b: (chunks) => <span className="font-semibold text-primary">{chunks}</span>,
        })}
      </p>

      <nav aria-label={t("pages")} className="flex items-center gap-1">
        <PageButton
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          label={t("previousPage")}
        >
          <ChevronLeft aria-hidden className="size-4" />
        </PageButton>
        {pageList(page, pages).map((item, index) =>
          item === "gap" ? (
            <span
              key={`gap-${index}`}
              aria-hidden
              className="hidden size-9 place-items-center text-muted-foreground sm:grid"
            >
              <Ellipsis className="size-4" />
            </span>
          ) : (
            <PageButton
              key={item}
              current={item === page}
              onClick={() => onPageChange(item)}
              label={t("goToPage", { page: item })}
              className={item === page ? undefined : "hidden sm:grid"}
            >
              {f.number(item)}
            </PageButton>
          ),
        )}
        <PageButton
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
          label={t("nextPage")}
        >
          <ChevronRight aria-hidden className="size-4" />
        </PageButton>
      </nav>

      {onPageSizeChange ? (
        <Select value={String(pageSize)} onValueChange={(v) => onPageSizeChange(Number(v))}>
          <SelectTrigger
            className="w-auto min-w-28 border-primary/60 text-primary"
            aria-label={t("rowsPerPage")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {sizes.map((size) => (
              <SelectItem key={size} value={String(size)}>
                {t("perPage", { size })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <span className="hidden w-28 sm:block" />
      )}
    </div>
  );
}

function PageButton({
  children,
  current = false,
  disabled = false,
  onClick,
  label,
  className,
}: {
  children: React.ReactNode;
  current?: boolean;
  disabled?: boolean;
  onClick: () => void;
  label: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-current={current ? "page" : undefined}
      className={cn(
        "grid size-9 place-items-center rounded-lg text-sm tabular-nums transition-colors outline-none",
        "focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40",
        current
          ? "bg-primary font-semibold text-primary-foreground shadow-sm"
          : "text-foreground hover:bg-accent hover:text-primary",
        className,
      )}
    >
      {children}
    </button>
  );
}

/** 1 … 4 5 6 … 17 — first, last, and two either side of the current page. */
export function pageList(page: number, pages: number): (number | "gap")[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const out: (number | "gap")[] = [1];
  const start = Math.max(2, Math.min(page - 1, pages - 4));
  const end = Math.min(pages - 1, Math.max(page + 1, 5));
  if (start > 2) out.push("gap");
  for (let p = start; p <= end; p++) out.push(p);
  if (end < pages - 1) out.push("gap");
  out.push(pages);
  return out;
}
