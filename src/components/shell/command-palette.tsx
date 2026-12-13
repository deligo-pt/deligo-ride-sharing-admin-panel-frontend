"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// cmdk (~30 kB gz) loads the first time the palette opens, not with every page.
const CommandPaletteDialog = dynamic(() => import("./command-palette-dialog"), { ssr: false });

/**
 * ⌘K / Ctrl+K: jump to any page.
 * - `sidebar`: food's "Search Menu…" box under the logo (design_plan.md X1); owns the shortcut.
 * - `rail`: the same, as an icon in the collapsed sidebar.
 * - `icon`: a search icon in the phone top bar.
 * Only the instance with `shortcut` listens for Ctrl+K, so the key never toggles twice.
 */
export function CommandPalette({
  variant = "icon",
  shortcut = false,
  className,
}: {
  variant?: "sidebar" | "rail" | "icon";
  shortcut?: boolean;
  className?: string;
}) {
  const t = useTranslations("shell");
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const show = (next: boolean) => {
    if (next) setLoaded(true);
    setOpen(next);
  };

  useEffect(() => {
    if (!shortcut) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setLoaded(true);
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcut]);

  const dialog = loaded && <CommandPaletteDialog open={open} onOpenChange={show} />;

  if (variant === "sidebar")
    return (
      <>
        <button
          type="button"
          onClick={() => show(true)}
          aria-label={t("searchLabel")}
          className={cn(
            "flex h-10 w-full items-center gap-2 rounded-lg border border-sidebar-border bg-white px-3 text-left text-sm text-muted-foreground shadow-xs transition-colors outline-none",
            "hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-sidebar-ring",
            className,
          )}
        >
          <Search aria-hidden className="size-4 shrink-0" />
          <span className="flex-1 truncate">{t("searchMenu")}</span>
          <kbd className="rounded border bg-muted px-1.5 font-mono text-[10px] font-medium">
            Ctrl K
          </kbd>
        </button>
        {dialog}
      </>
    );

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => show(true)}
        aria-label={t("searchLabel")}
        className={cn(variant === "rail" && "mx-auto text-primary", className)}
      >
        <Search />
      </Button>
      {dialog}
    </>
  );
}
