"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { humanizeCode } from "@/services/eligibility";
import type { Assignment, AssignmentProblem } from "@/services/assignments";

const VARIANT = {
  ACTIVE: "success",
  SUSPENDED: "warning",
  TERMINATED: "neutral",
  REPLACED: "neutral",
  // Old rows only: never offered as a filter.
  PENDING: "neutral",
} as const;
const isKnown = (v: string): v is keyof typeof VARIANT => v in VARIANT;

/** The status, and whether an active pair can take rides now. */
export function AssignmentBadges({
  a,
}: {
  a: Pick<Assignment, "status" | "problems" | "warnings">;
}) {
  const t = useTranslations("assignments");
  return (
    <div className="flex flex-wrap items-center gap-1">
      {isKnown(a.status) ? (
        <Badge variant={VARIANT[a.status]}>{t(`status.${a.status}`)}</Badge>
      ) : (
        <Badge variant="neutral">{humanizeCode(a.status) || "—"}</Badge>
      )}
      {a.problems.length > 0 && <Badge variant="danger">{t("cantDrive")}</Badge>}
      {a.warnings.length > 0 && <Badge variant="warning">{t("warning")}</Badge>}
    </div>
  );
}

export const KNOWN_PROBLEMS = [
  "VEHICLE_NOT_APPROVED",
  "VEHICLE_SUSPENDED",
  "VEHICLE_INSURANCE_EXPIRED",
  "VEHICLE_INSPECTION_EXPIRED",
  "DRIVER_DOCUMENT_EXPIRED",
  "DRIVER_IMT_REGISTRATION_EXPIRED",
  "DRIVER_GROUP_2_INVALID",
  "DRIVER_CMTVDE_INVALID",
  "CRIMINAL_RECORD_CHECK_REQUIRED",
  "OPERATOR_MISSING",
  "OPERATOR_ASSOCIATION_SUSPENDED",
  "OPERATOR_ASSOCIATION_TERMINATION_REQUESTED",
] as const;

/** A reason in our words; an unknown one shows the server's sentence. */
export function useProblemText() {
  const t = useTranslations("assignments.problem");
  return (p: AssignmentProblem) => {
    const known = KNOWN_PROBLEMS.find((k) => k === p.code);
    return known ? t(known) : p.message || humanizeCode(p.code);
  };
}
