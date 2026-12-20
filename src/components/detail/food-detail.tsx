"use client";

import type { LucideIcon } from "lucide-react";
import { useState } from "react";
import { ArrowLeftCircle, ChevronDown, UserRound } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn, initials } from "@/lib/utils";

/**
 * Deligo Food's detail page (FleetManagerDetails / VendorDetails;
 * design_plan.md X6b): a pink "Go back" link, then ONE card — pink gradient
 * header with a big round photo, name, e-mail / phone and the status badges
 * top-right; collapsible white sections; the actions in a row at the bottom
 * right. Differences on purpose: no fade-in (X0), and the action row sticks to
 * the bottom of the screen so it is always in reach.
 */
export function DetailPage({
  back,
  title,
  photoUrl,
  avatarText,
  icon: Icon = UserRound,
  lines,
  badges,
  notice,
  actions,
  children,
}: {
  back: { href: `/${string}`; label: string };
  title: React.ReactNode;
  /** Round photo; falls back to initials of `avatarText`, then the icon. */
  photoUrl?: string | null;
  avatarText?: string;
  icon?: LucideIcon;
  /** Under the name: e-mail, phone, dates. */
  lines?: React.ReactNode[];
  badges?: React.ReactNode;
  /** A slim line between the header and the sections ("Next step: …"). */
  notice?: React.ReactNode;
  /** Bottom-right action row. */
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const shownLines = (lines ?? []).filter(Boolean);
  return (
    <div className="flex flex-col gap-4">
      <BackLink href={back.href} label={back.label} />
      {/* overflow-clip, not hidden: the sticky action row must still stick. */}
      <article className="overflow-clip rounded-2xl bg-gray-50 shadow-lg">
        <header className="relative flex flex-col gap-4 bg-brand-gradient p-6 text-white sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <ProfilePhoto url={photoUrl} text={avatarText} icon={Icon} />
            <div className="min-w-0">
              <h1 className="text-2xl font-bold break-words">{title}</h1>
              {shownLines.map((line, i) => (
                <p key={i} className="truncate opacity-90">
                  {line}
                </p>
              ))}
            </div>
          </div>
          {badges && (
            <div className="flex flex-wrap items-center gap-2 sm:max-w-[50%] sm:justify-end [&_[data-slot=badge]]:bg-white/90 [&_[data-slot=badge]]:shadow-sm">
              {badges}
            </div>
          )}
        </header>
        <div className="flex flex-col gap-6 p-4 sm:p-6">
          {notice}
          {children}
        </div>
        {actions && <ActionBar>{actions}</ActionBar>}
      </article>
    </div>
  );
}

/** Food's pink "Go back" link above a detail page. */
export function BackLink({ href, label }: { href: `/${string}`; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex w-fit items-center gap-2 rounded-md text-sm font-medium text-primary outline-none hover:text-brand-700 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <ArrowLeftCircle aria-hidden className="size-5" />
      {label}
    </Link>
  );
}

/** Food's round photo; a missing or broken photo falls back to initials, then the icon. */
function ProfilePhoto({
  url,
  text,
  icon: Icon,
}: {
  url?: string | null;
  text?: string;
  icon: LucideIcon;
}) {
  const [broken, setBroken] = useState<string | null>(null);
  if (url && broken !== url)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- remote photo of any host
      <img
        src={url}
        alt=""
        onError={() => setBroken(url)}
        className="size-20 shrink-0 rounded-full border-4 border-white object-cover shadow-md"
      />
    );
  return (
    <span
      aria-hidden
      className="grid size-20 shrink-0 place-items-center rounded-full border-4 border-white/40 bg-white/20 text-2xl font-bold"
    >
      {text ? initials(text) : <Icon className="size-10" />}
    </span>
  );
}

/** Food's bottom-right action row; sticks to the bottom of the screen. */
export function ActionBar({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "sticky bottom-0 z-10 border-t border-gray-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6",
        // Phone: a compact 2-column grid; wider: food's right-aligned row.
        "grid grid-cols-2 gap-2 *:w-full max-sm:[&_[data-slot=button]]:h-8 max-sm:[&_[data-slot=button]]:w-full max-sm:[&_[data-slot=button]]:px-2 max-sm:[&_[data-slot=button]]:text-xs",
        // An odd last button takes the whole row.
        "max-sm:[&>:last-child:nth-child(odd)]:col-span-2",
        "sm:flex sm:flex-wrap sm:items-center sm:justify-end sm:gap-3 sm:*:w-auto",
      )}
    >
      {children}
    </div>
  );
}

/**
 * Food's collapsible section (AgentOrVendorSection): white card, pink icon,
 * bold title, ⌄. Native <details>, so it opens with no script and no animation.
 */
export function DetailSection({
  title,
  icon: Icon,
  defaultOpen = true,
  aside,
  className,
  children,
}: {
  title: React.ReactNode;
  icon: LucideIcon;
  defaultOpen?: boolean;
  /** Small text or a badge on the right of the title. */
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <details open={defaultOpen} className={cn("group rounded-lg bg-white shadow-md", className)}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg p-4 outline-none hover:bg-brand-50/60 focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-center gap-2">
          <Icon aria-hidden className="size-5 shrink-0 text-primary" />
          <h2 className="text-lg font-semibold">{title}</h2>
        </span>
        <span className="flex shrink-0 items-center gap-3">
          {aside}
          <ChevronDown
            aria-hidden
            className="size-5 transition-transform group-open:rotate-180 motion-reduce:transition-none"
          />
        </span>
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  );
}
