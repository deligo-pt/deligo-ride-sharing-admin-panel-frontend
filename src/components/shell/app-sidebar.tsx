"use client";

import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { writeSidebarCookie } from "@/lib/sidebar-cookie";
import { cn } from "@/lib/utils";
import { CommandPalette } from "./command-palette";
import { Logo } from "./logo";
import { NavList } from "./nav-list";

/**
 * Desktop sidebar (≥1024 px): 280 px, slides down to a 72 px icon rail.
 * Deligo Food look (design_plan.md X1): pink wash, pink border, pink logo text,
 * a "Search menu" box under the logo and a small footer. The width eases with
 * a slight overshoot and the logo spins once per toggle.
 */
export function AppSidebar({
  initialCollapsed,
  year,
}: {
  initialCollapsed: boolean;
  /** From the server, so the footer never differs between server and browser. */
  year: number;
}) {
  const t = useTranslations("shell");
  const [collapsed, setCollapsed] = useState(initialCollapsed);

  const toggle = () => {
    setCollapsed((value) => {
      writeSidebarCookie(!value);
      return !value;
    });
  };

  const toggleLabel = collapsed ? t("expandSidebar") : t("collapseSidebar");

  return (
    // z-40 keeps the handle above the sticky top bar (z-30) it overlaps.
    <aside
      className={cn(
        "sticky top-0 z-40 hidden h-svh shrink-0 flex-col border-r border-sidebar-border bg-sidebar-gradient shadow-xl lg:flex",
        // Smooth, no overshoot (a springy curve looked unsteady with the logo).
        "transition-[width] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none",
        collapsed ? "w-[72px]" : "w-[280px]",
      )}
    >
      <div
        className={cn(
          // Same left padding open or closed: 16 px + a 40 px mark is centred in the
          // 72 px rail, so the mark never moves; the name fades and is clipped.
          "flex h-[72px] shrink-0 items-center overflow-hidden border-b border-sidebar-border px-4",
        )}
      >
        <Link
          href="/dashboard"
          className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <Logo textHidden={collapsed} />
        </Link>
      </div>

      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={toggle}
            aria-label={toggleLabel}
            aria-expanded={!collapsed}
            className={cn(
              "absolute top-6 -right-3 grid size-6 place-items-center rounded-full border border-sidebar-border bg-background text-muted-foreground shadow-sm transition-colors outline-none",
              "hover:border-primary hover:text-primary focus-visible:ring-2 focus-visible:ring-sidebar-ring",
            )}
          >
            <ChevronLeft
              aria-hidden
              className={cn(
                "size-3.5 transition-transform duration-300 motion-reduce:transition-none",
                collapsed && "rotate-180",
              )}
            />
          </button>
        </TooltipTrigger>
        <TooltipContent side="right">{toggleLabel}</TooltipContent>
      </Tooltip>

      <div className={cn("shrink-0 px-3 pt-3", collapsed && "flex justify-center px-2")}>
        <CommandPalette variant={collapsed ? "rail" : "sidebar"} shortcut />
      </div>

      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
        <div className={cn("p-3", collapsed && "px-2")}>
          <NavList collapsed={collapsed} />
        </div>
      </div>

      {!collapsed && (
        <p className="shrink-0 border-t border-sidebar-border px-3 py-3 text-center text-xs text-muted-foreground">
          {t.rich("footer", {
            year,
            em: (chunks) => <span className="text-primary">{chunks}</span>,
          })}
        </p>
      )}
    </aside>
  );
}
