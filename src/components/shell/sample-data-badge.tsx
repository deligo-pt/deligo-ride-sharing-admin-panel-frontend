"use client";

import { FlaskConical } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSession } from "@/components/session/session-provider";
import { findNavItem } from "@/config/nav";
import { usePathname } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * Real sign-in on a page that still shows sample data (api_plan.md D5): says
 * so in the top bar. Pages marked `live` in config/nav.ts (People, R15) don't
 * show it.
 */
export function SampleDataBadge() {
  const t = useTranslations("shell");
  const { session } = useSession();
  const pathname = usePathname();
  if (!session.accountRole) return null;
  if (findNavItem(pathname)?.item.live) return null;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="warning" tabIndex={0} className="hidden cursor-help gap-1 sm:inline-flex">
          <FlaskConical aria-hidden className="size-3" />
          {t("sampleData")}
        </Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{t("sampleDataHint")}</TooltipContent>
    </Tooltip>
  );
}
