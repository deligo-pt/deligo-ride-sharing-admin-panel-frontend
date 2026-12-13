"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import {
  findActiveNavKey,
  findNavItem,
  moduleOf,
  navHref,
  type NavGroup,
  type NavGroupKey,
  type NavKey,
} from "@/config/nav";
import { useAllowedNav } from "@/components/session/permissions";
import { Link, usePathname } from "@/i18n/navigation";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useNavCounts } from "@/features/reviews/nav-counts";
import { PRELOAD } from "@/features/people/queries";
import { isApiAuth } from "@/lib/api/config";

/**
 * The grouped menu, shared by the desktop sidebar and the mobile drawer.
 *
 * Each group is a drawer: its heading opens it and closes whichever was open
 * (one at a time). The group holding the current page starts open and opens
 * again when the page changes from elsewhere (⌘K, a breadcrumb).
 * `collapsed` = the icon rail: one icon per group, clicking it pops the
 * group's pages out to the right. Only modules the role can view are listed.
 *
 * Deligo Food look (design_plan.md X1): pink icons, grey labels, sub-pages as
 * plain text, a pink count badge on a closed group (sum of its pages' counts).
 * Food's groups and wording (X2): a group with one page is a plain link, and
 * status links ("Active Drivers") light up from the filters in the URL.
 */
export function NavList({
  collapsed = false,
  onNavigate,
}: {
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const tShell = useTranslations("shell");
  const nav = useAllowedNav();
  const pathname = usePathname();
  const params = useSearchParams();
  const active = findNavItem(pathname);
  const activeKey = findActiveNavKey(pathname, params);
  const activeGroup = active?.group.key ?? null;

  const [openGroup, setOpenGroup] = useState<NavGroupKey | null>(activeGroup);
  // Follow navigation: when the current page moves to another group, open it.
  // (State adjusted during render — React's documented alternative to an effect.)
  const [seenGroup, setSeenGroup] = useState(activeGroup);
  if (activeGroup !== seenGroup) {
    setSeenGroup(activeGroup);
    if (activeGroup) setOpenGroup(activeGroup);
  }

  return (
    <nav aria-label={tShell("mainMenu")} className="flex flex-col gap-1">
      {nav.map((group) =>
        group.items.length === 1 && group.items[0] ? (
          <SingleLink
            key={group.key}
            group={group}
            item={group.items[0]}
            active={group.items[0].key === activeKey}
            collapsed={collapsed}
            onNavigate={onNavigate}
          />
        ) : collapsed ? (
          <RailGroup
            key={group.key}
            group={group}
            activeKey={activeKey}
            current={group.key === activeGroup}
            onNavigate={onNavigate}
          />
        ) : (
          <DrawerGroup
            key={group.key}
            group={group}
            activeKey={activeKey}
            current={group.key === activeGroup}
            open={openGroup === group.key}
            onToggle={() => setOpenGroup((key) => (key === group.key ? null : group.key))}
            onNavigate={onNavigate}
          />
        ),
      )}
    </nav>
  );
}

type GroupProps = {
  group: NavGroup;
  activeKey: NavKey | undefined;
  /** The current page lives in this group. */
  current: boolean;
  onNavigate?: () => void;
};

function DrawerGroup({
  group,
  activeKey,
  current,
  open,
  onToggle,
  onNavigate,
}: GroupProps & { open: boolean; onToggle: () => void }) {
  const t = useTranslations("nav");
  const tCount = useTranslations("review.pending");
  // useId, not the group key: the desktop sidebar and the mobile drawer can both be in the DOM.
  const panelId = useId();
  const counts = useNavCounts();
  const total = group.items.reduce((sum, item) => sum + (counts[item.key] ?? 0), 0);

  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className={cn(
          "group flex min-h-10 w-full items-center gap-3 rounded-lg px-2.5 py-2 text-[15px] leading-snug font-medium text-sidebar-foreground transition-colors outline-none",
          "hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring",
          // A closed group holding the current page is highlighted as a whole (R9; no dot).
          current && !open && "bg-sidebar-accent",
        )}
      >
        <group.icon aria-hidden className="size-[18px] shrink-0 text-primary" />
        <span className="flex-1 text-left">{t(`groups.${group.key}`)}</span>
        {!open && total > 0 && (
          <CountBadge count={total} label={tCount("navCount", { count: total })} />
        )}
        <ChevronDown
          aria-hidden
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-300 motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>

      {/* grid-rows 0fr → 1fr animates to the content's real height; inert keeps
          the hidden links out of the tab order and the accessibility tree. */}
      <div
        id={panelId}
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <ul className="mt-1 mb-1.5 flex flex-col gap-0.5 pl-8">
            {group.items.map((item, index) => (
              <li
                key={item.key}
                // Links slide in one after another when the drawer opens; all leave together.
                style={{ transitionDelay: open ? `${60 + index * 40}ms` : "0ms" }}
                className={cn(
                  "transition-[opacity,translate] duration-300 motion-reduce:transition-none",
                  open ? "translate-x-0 opacity-100" : "-translate-x-2 opacity-0",
                )}
              >
                <ItemLink
                  item={item}
                  active={item.key === activeKey}
                  onNavigate={onNavigate}
                  plain
                />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function RailGroup({ group, activeKey, current, onNavigate }: GroupProps) {
  const t = useTranslations("nav");
  const [open, setOpen] = useState(false);
  const label = t(`groups.${group.key}`);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={label}
              className={cn(
                "group mx-auto grid size-10 place-items-center rounded-md transition-colors outline-none",
                "hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                (current || open) && "bg-sidebar-accent",
              )}
            >
              <group.icon aria-hidden className="size-[18px] text-primary" />
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        {!open && <TooltipContent side="right">{label}</TooltipContent>}
      </Tooltip>
      <PopoverContent side="right" align="start" sideOffset={12} className="w-56 gap-1 p-1.5">
        <p className="text-micro px-2 pt-1 pb-1 text-muted-foreground">{label}</p>
        {group.items.map((item) => (
          <ItemLink
            key={item.key}
            item={item}
            active={item.key === activeKey}
            onNavigate={() => {
              setOpen(false);
              onNavigate?.();
            }}
          />
        ))}
      </PopoverContent>
    </Popover>
  );
}

/** A group with one page (Dashboard, Reports, Settings): a link that looks like a group heading. */
function SingleLink({
  group,
  item,
  active,
  collapsed,
  onNavigate,
}: {
  group: NavGroup;
  item: NavGroup["items"][number];
  active: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const t = useTranslations("nav");
  const label = t(`groups.${group.key}`);
  if (collapsed)
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Link
            href={navHref(item)}
            onClick={onNavigate}
            aria-label={label}
            aria-current={active ? "page" : undefined}
            className={cn(
              "mx-auto grid size-10 place-items-center rounded-md transition-colors outline-none",
              "hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring",
              active && "bg-sidebar-accent",
            )}
          >
            <group.icon aria-hidden className="size-[18px] text-primary" />
          </Link>
        </TooltipTrigger>
        <TooltipContent side="right">{label}</TooltipContent>
      </Tooltip>
    );
  return (
    <Link
      href={navHref(item)}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-10 w-full items-center gap-3 rounded-lg px-2.5 py-2 text-[15px] leading-snug font-medium text-sidebar-foreground transition-colors outline-none",
        "hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring",
        active && "bg-sidebar-accent text-primary",
      )}
    >
      <group.icon aria-hidden className="size-[18px] shrink-0 text-primary" />
      <span className="flex-1">{label}</span>
    </Link>
  );
}

/** Pink pill with a waiting count, as on the food menu. */
function CountBadge({ count, label }: { count: number; label: string }) {
  return (
    <span
      className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground tabular-nums"
      aria-label={label}
      title={label}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

function ItemLink({
  item,
  active,
  onNavigate,
  plain = false,
}: {
  item: NavGroup["items"][number];
  active: boolean;
  onNavigate?: () => void;
  /** Text only (sub-pages of an open group); the rail popover keeps icons. */
  plain?: boolean;
}) {
  const t = useTranslations("nav");
  const tCount = useTranslations("review.pending");
  // Waiting-for-review counts (admin_plan.md R6); cached, so every link shares one request.
  const count = useNavCounts()[item.key];
  const preload = usePreload(item);
  return (
    <Link
      href={navHref(item)}
      onClick={onNavigate}
      onMouseEnter={preload}
      onFocus={preload}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex items-center gap-3 rounded-md px-2 text-sm text-sidebar-foreground/85 transition-colors outline-none",
        "hover:bg-sidebar-accent hover:text-primary focus-visible:ring-2 focus-visible:ring-sidebar-ring",
        plain ? "min-h-8 py-1" : "h-9",
        active && "bg-sidebar-accent font-medium text-primary",
      )}
    >
      {!plain && <item.icon aria-hidden className="size-4 shrink-0 text-primary" />}
      <span className="flex-1 truncate">{t(`menu.${item.key}`)}</span>
      {!!count && <CountBadge count={count} label={tCount("navCount", { count })} />}
    </Link>
  );
}

/**
 * Hovering (or tabbing to) a link starts loading that list's data (design_plan.md
 * X4), so the page often opens with its rows already there. Skipped while the
 * cached copy is still fresh (react-query `staleTime`). The page's code is
 * preloaded by `<Link>` itself.
 */
function usePreload(item: NavGroup["items"][number]) {
  const queryClient = useQueryClient();
  const preload = PRELOAD[moduleOf(item)];
  return () => {
    if (preload && isApiAuth()) void preload(queryClient);
  };
}
