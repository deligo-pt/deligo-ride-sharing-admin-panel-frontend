"use client";

import { useState } from "react";
import { parseAsString, useQueryState } from "nuqs";

/**
 * A list filter kept in the URL (`/drivers?account=ACTIVE`), so the food-style
 * status links in the menu (design_plan.md X2) open the list already filtered.
 * "All" is left out of the URL. When the value changes — from the filter box
 * or from a menu link — the list goes back to page 1.
 */
export function useUrlFilter(name: string, all: string, resetPage: () => void) {
  const [value, setValue] = useQueryState(
    name,
    parseAsString.withDefault(all).withOptions({
      history: "replace",
      clearOnDefault: true,
      scroll: false,
    }),
  );
  // State adjusted during render — React's documented alternative to an effect.
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    resetPage();
  }
  return [value, (next: string) => void setValue(next)] as const;
}
