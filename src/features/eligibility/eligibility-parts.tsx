"use client";

import { useTranslations } from "next-intl";
import { Ban } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  humanizeCode,
  isEligibilityStatus,
  isKnownReason,
  isReasonWeight,
  type DriverEligibility,
  type EligibilityReason,
} from "@/services/eligibility";

/**
 * The API's standing: eligible, needs review, not eligible, or temporarily blocked.
 * Only an explicit `eligible: true` shows green; a status we don't know is shown as sent.
 */
export function VerdictBadge({ value }: { value: Pick<DriverEligibility, "eligible" | "status"> }) {
  const t = useTranslations("eligibility.verdict");
  if (value.eligible) return <Badge variant="success">{t("ELIGIBLE")}</Badge>;
  const status = value.status;
  if (status === "TEMPORARILY_BLOCKED")
    return (
      <Badge variant="danger">
        <Ban aria-hidden />
        {t(status)}
      </Badge>
    );
  if (status === "ELIGIBILITY_REVIEW") return <Badge variant="warning">{t(status)}</Badge>;
  // "ELIGIBLE" without `eligible: true` is never shown as eligible.
  if (!status || isEligibilityStatus(status))
    return <Badge variant="danger">{t("NOT_ELIGIBLE")}</Badge>;
  return <Badge variant="danger">{humanizeCode(status)}</Badge>;
}

/** A translated reason; a code we don't know shows the API's sentence, or the code as words. */
export function useReasonLabel() {
  const t = useTranslations("eligibility.reason");
  return (r: Pick<EligibilityReason, "code" | "message">) =>
    isKnownReason(r.code) ? t(r.code) : r.message || humanizeCode(r.code);
}

/** Red for what stops rides, amber for what needs a review; an unknown weight counts as stopping. */
export const weightDot = (severity: string) =>
  severity === "REVIEW" ? "bg-warning" : "bg-destructive";

/** "Stops rides" / "Needs review" / "Temporary block"; nothing for an old-style reason. */
export function WeightTag({ severity }: { severity: string }) {
  const t = useTranslations("eligibility.weight");
  if (!isReasonWeight(severity)) return null;
  return (
    <Badge variant={severity === "REVIEW" ? "warning" : "danger"} className="text-[11px]">
      {t(severity)}
    </Badge>
  );
}

/** `weights`: show the tag beside each reason (pages with room for it). */
export function ReasonList({
  items,
  weights = false,
}: {
  items: EligibilityReason[];
  weights?: boolean;
}) {
  const label = useReasonLabel();
  return (
    <ul className="flex flex-col gap-1 text-sm">
      {items.map((r) => (
        <li key={r.code || r.message} className="flex items-start gap-2">
          <span
            aria-hidden
            className={cn("mt-2 size-1.5 shrink-0 rounded-full", weightDot(r.severity))}
          />
          <span className="min-w-0">{label(r)}</span>
          {weights && <WeightTag severity={r.severity} />}
        </li>
      ))}
    </ul>
  );
}

export function Reasons({ value, weights }: { value: DriverEligibility; weights?: boolean }) {
  const t = useTranslations("eligibility");
  if (value.reasons.length) return <ReasonList items={value.reasons} weights={weights} />;
  return (
    <span className="text-sm text-muted-foreground">
      {t(value.eligible ? "noReasons" : "reasonsMissing")}
    </span>
  );
}
