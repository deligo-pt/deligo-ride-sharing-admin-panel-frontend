"use client";

import { TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useAllowedNav } from "@/components/session/permissions";
import { Link } from "@/i18n/navigation";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * The red SOS square of the Deligo Food top bar (design_plan.md X1). Opens
 * Complaints & safety; hidden for roles that may not open it.
 */
export function SosButton() {
  const t = useTranslations("shell");
  const allowed = useAllowedNav().some((group) =>
    group.items.some((item) => item.key === "support"),
  );
  if (!allowed) return null;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          href="/support"
          aria-label={t("sos")}
          className="grid size-10 place-items-center rounded-lg bg-linear-to-br from-red-500 to-rose-600 text-white shadow-md transition-transform outline-none hover:scale-105 focus-visible:ring-2 focus-visible:ring-red-400 motion-reduce:transition-none"
        >
          <TriangleAlert aria-hidden className="size-5" />
        </Link>
      </TooltipTrigger>
      <TooltipContent>{t("sos")}</TooltipContent>
    </Tooltip>
  );
}
