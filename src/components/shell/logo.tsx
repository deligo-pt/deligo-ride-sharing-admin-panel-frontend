import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * DeliGo mark + "DeliGo Ride Admin" in pink, like the food panels'
 * "DeliGo Admin" / "DeliGo Fleet Manager" (design_plan.md X1).
 * `compact` shows the mark only (top bar on phones). `textHidden` fades the
 * name out but keeps it in place, so the collapsing sidebar slides over it
 * smoothly while the mark stays still.
 */
export function Logo({
  compact = false,
  textHidden = false,
  className,
}: {
  compact?: boolean;
  textHidden?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <Image
        src="/deligo-logo.png"
        alt=""
        width={40}
        height={40}
        className="size-10 shrink-0 rounded-xl shadow-md"
      />
      {!compact && (
        <span
          aria-hidden={textHidden || undefined}
          className={cn(
            "text-xl font-bold tracking-tight whitespace-nowrap text-primary transition-opacity duration-200 ease-out motion-reduce:transition-none",
            textHidden && "opacity-0",
          )}
        >
          DeliGo Ride Admin
        </span>
      )}
    </span>
  );
}
