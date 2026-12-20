"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import {
  humanizeCode,
  isKnownReason,
  type DriverEligibility,
  type EligibilityReason,
} from "@/services/eligibility";

/** The API's verdict: can drive, can't drive, or blocked (by an admin or a compliance restriction). */
export function VerdictBadge({ value }: { value: Pick<DriverEligibility, "eligible" | "status"> }) {
  const t = useTranslations("eligibility.verdict");
  if (value.eligible) return <Badge variant="success">{t("yes")}</Badge>;
  return value.status === "TEMPORARILY_BLOCKED" ? (
    <Badge variant="warning">{t("blocked")}</Badge>
  ) : (
    <Badge variant="danger">{t("no")}</Badge>
  );
}

/** A translated reason; a code we don't know shows the API's sentence, or the code as words. */
export function useReasonLabel() {
  const t = useTranslations("eligibility.reason");
  return (r: EligibilityReason) =>
    isKnownReason(r.code) ? t(r.code) : r.message || humanizeCode(r.code);
}

export function ReasonList({ items }: { items: EligibilityReason[] }) {
  const label = useReasonLabel();
  return (
    <ul className="flex flex-col gap-1 text-sm">
      {items.map((r) => (
        <li key={r.code || r.message} className="flex gap-2">
          <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-destructive" />
          {label(r)}
        </li>
      ))}
    </ul>
  );
}

export function Reasons({ value }: { value: DriverEligibility }) {
  const t = useTranslations("eligibility");
  if (value.reasons.length) return <ReasonList items={value.reasons} />;
  return (
    <span className="text-sm text-muted-foreground">
      {t(value.eligible ? "noReasons" : "reasonsMissing")}
    </span>
  );
}
