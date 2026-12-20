"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { isAssociationStatus, isContractStatus, type Association } from "@/services/associations";
import { humanizeCode } from "@/services/eligibility";

const VARIANT = {
  INVITED: "info",
  PENDING: "info",
  PENDING_ACCEPTANCE: "info",
  PENDING_REVIEW: "info",
  ACTIVE: "success",
  SUSPENDED: "warning",
  TERMINATION_REQUESTED: "warning",
  REJECTED: "danger",
  TERMINATED: "neutral",
} as const;

/** The association's status; one we don't know is shown as words. */
export function AssociationBadge({ status }: { status: string }) {
  const t = useTranslations("associations.status");
  return isAssociationStatus(status) ? (
    <Badge variant={VARIANT[status]}>{t(status)}</Badge>
  ) : (
    <Badge variant="neutral">{humanizeCode(status) || "—"}</Badge>
  );
}

/** An active link is no use while the fleet itself may not operate. */
export function FleetBlockedBadge({ value }: { value: Pick<Association, "fleetOperational"> }) {
  const t = useTranslations("associations");
  return value.fleetOperational ? null : (
    <Badge variant="danger" title={t("fleetBlockedHint")}>
      {t("fleetBlocked")}
    </Badge>
  );
}

export function useContractStatus() {
  const t = useTranslations("associations.contractStatus");
  return (status: string) =>
    isContractStatus(status) ? t(status) : humanizeCode(status) || t("NOT_PROVIDED");
}
