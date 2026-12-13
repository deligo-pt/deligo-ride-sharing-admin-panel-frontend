"use client";

import { Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { SearchInput } from "@/components/data/filter-bar";

/**
 * The review lists' APIs have no `search`, so these pages load one big page
 * (the API's maximum, 100) and search it here, like the People lists.
 * If a queue ever holds more, the note says search covers the first 100 only.
 */
export const QUEUE_LIMIT = 100;

/** Case-insensitive "contains" over the given fields. */
export function matchesSearch(needle: string, ...fields: (string | null | undefined)[]) {
  if (!needle) return true;
  const n = needle.toLowerCase();
  return fields.some((f) => f?.toLowerCase().includes(n));
}

export function QueueSearch({
  value,
  onChange,
  placeholder,
  loaded,
  total,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** Rows loaded, and the API's total: a note when they differ. */
  loaded?: number;
  total?: number;
}) {
  const t = useTranslations("review.search");
  return (
    <div className="flex flex-col gap-1.5">
      <div className="w-full sm:w-80">
        <SearchInput value={value} onChange={onChange} placeholder={placeholder} />
      </div>
      {loaded !== undefined && total !== undefined && total > loaded && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Info aria-hidden className="size-3.5" />
          {t("capped", { shown: loaded, total })}
        </p>
      )}
    </div>
  );
}
