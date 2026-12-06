"use client";

import { FlaskConical } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSession } from "@/components/session/session-provider";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * Real sign-in with sample screens (api_plan.md D5): says so in the top bar,
 * so a real admin doesn't take the sample drivers, rides and payments for real ones.
 */
export function SampleDataBadge() {
  const t = useTranslations("shell");
  const { session } = useSession();
  if (!session.accountRole) return null;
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
