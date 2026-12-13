import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * The pink gradient banner every Deligo Food page opens with (food's
 * `TitleHeader`; design_plan.md X1): white title, light-pink subtitle, an
 * optional white action on the right and a round back button on detail pages.
 *
 * No entry animation on purpose: food fades its banner in, which makes pages
 * feel slower (X0). `compact` is the slim version for busy list pages.
 */
export function PageBanner({
  title,
  subtitle,
  action,
  back,
  compact = false,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Right side: use `BannerButton`, or any small controls. */
  action?: ReactNode;
  back?: { href: string; label: string };
  compact?: boolean;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "bg-brand-gradient rounded-xl text-white shadow-lg",
        compact ? "px-5 py-3" : "px-6 py-6",
        className,
      )}
    >
      <div
        className={cn(
          "flex flex-col justify-between lg:flex-row lg:items-center",
          compact ? "gap-2" : "gap-4",
        )}
      >
        <div className="flex min-w-0 gap-3">
          {back && (
            <Link
              href={back.href}
              aria-label={back.label}
              className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-white/25 transition-colors outline-none hover:bg-white/35 focus-visible:ring-2 focus-visible:ring-white"
            >
              <ArrowLeft aria-hidden className="size-5" />
            </Link>
          )}
          <div className="min-w-0">
            <h1
              className={cn(
                "font-bold tracking-tight break-words",
                compact ? "text-xl md:text-2xl" : "text-2xl md:text-3xl",
              )}
            >
              {title}
            </h1>
            {subtitle && (
              <p className={cn("text-pink-100", compact ? "hidden text-sm sm:block" : "mt-1")}>
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {/* Normal text colour inside: buttons and filters here keep their own look
            rather than picking up the banner's white text. */}
        {action && (
          <div className="flex shrink-0 flex-wrap items-center gap-2 text-foreground">{action}</div>
        )}
      </div>
    </header>
  );
}

/** White button with pink text for the banner's right side ("Export", "Add …"). */
export const bannerButtonClass =
  "inline-flex h-10 items-center gap-2 rounded-md bg-white px-4 text-sm font-medium text-primary shadow-sm transition-colors outline-none hover:bg-pink-50 focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60 [&_svg]:size-4";
