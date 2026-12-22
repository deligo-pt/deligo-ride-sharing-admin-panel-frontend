"use client";

import { useQuery } from "@tanstack/react-query";
import { Building2, Car, CircleGauge, Handshake, Link2, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/badges/status-badge";
import { KeyValueGrid } from "@/components/detail/detail-parts";
import { BackLink, DetailPage, DetailSection } from "@/components/detail/food-detail";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { DetailSkeleton, EmptyState, ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { useFormat } from "@/lib/use-format";
import { assignmentsHref } from "@/features/assignments/queries";
import { eligibilityListHref } from "@/features/eligibility/queries";
import { associationsHref, associationsKey } from "@/features/associations/queries";
import { operatorIdOfUser } from "@/services/associations";
import { BlockControl } from "@/features/reviews/block-control";
import { OperatorPendingRenewal } from "@/features/reviews/licence-renewals";
import { StatusControl } from "./status-control";
import { operatorHref } from "@/features/reviews/operator-review-page";
import { operatorQueueKey } from "@/features/reviews/operator-review-card";
import { vehiclesHref, vehiclesKey } from "./queries";
import { vehicleFleetOfUser } from "@/services/people";
import { fleetKey, useFleetAccounts, useWaitingOperators } from "./fleet-data";

/**
 * One fleet account from the real API (admin_plan.md R13). Account from the
 * cached list (no `GET /users/:id`); company only while the operator waits
 * in the approval queue. Block / Unblock for TVDE operators (guide §8).
 */
export function FleetLiveDetail({ id }: { id: string }) {
  const t = useTranslations("people.fleetManager");
  const tList = useTranslations("people.fleet");
  const format = useFormat();
  const query = useFleetAccounts();
  const waiting = useWaitingOperators();
  const user = query.data?.find((u) => u.id === id);

  if (query.isPending) return <DetailSkeleton />;
  if (query.isError)
    return (
      <ErrorState
        error={query.error}
        title={t("loadFailed")}
        onRetry={() => void query.refetch()}
      />
    );
  if (!user)
    return (
      <div className="flex flex-col gap-4">
        <BackLink href="/fleet-managers" label={t("back")} />
        <EmptyState title={t("notFound")} description={t("notFoundBody")} />
      </div>
    );

  const isOperator = user.role === "TVDE_OPERATOR";
  const roleLabel =
    user.role === "TVDE_OPERATOR" || user.role === "FLEET_MANAGER"
      ? tList(`roles.${user.role}`)
      : user.role;
  const applicant = waiting.data?.get(user.id);
  const c = applicant?.company;

  return (
    <DetailPage
      back={{ href: "/fleet-managers", label: t("back") }}
      title={c?.tradingName || user.name}
      avatarText={c?.tradingName || user.name}
      icon={Building2}
      lines={[roleLabel, user.email, user.phone]}
      badges={<StatusBadge kind="userAccount" value={user.accountStatus} />}
      notice={
        !isOperator ? (
          <InlineAlert tone="info">{t("fleetRole")}</InlineAlert>
        ) : (
          <OperatorPendingRenewal userId={user.id} />
        )
      }
      actions={
        <>
          {isOperator && <AssociationsLink userId={user.id} />}
          {isOperator && <VehiclesLink userId={user.id} />}
          {isOperator && <AssignmentsLink userId={user.id} />}
          {isOperator && <EligibilityLink userId={user.id} />}
          {isOperator && (
            <BlockControl
              userId={user.id}
              name={c?.tradingName || user.name}
              accountStatus={user.accountStatus}
              module="fleet"
              invalidate={[fleetKey, operatorQueueKey]}
            />
          )}
          <StatusControl
            userId={user.id}
            name={c?.tradingName || user.name}
            role={user.role}
            accountStatus={user.accountStatus}
            module="fleet"
            invalidate={[fleetKey, operatorQueueKey]}
          />
        </>
      }
    >
      <DetailSection title={t("account.title")} icon={UserRound}>
        <KeyValueGrid
          items={[
            { label: t("account.email"), value: user.email },
            { label: t("account.phone"), value: user.phone ?? "" },
            { label: t("account.role"), value: roleLabel },
            {
              label: t("account.status"),
              value: <StatusBadge kind="userAccount" value={user.accountStatus} />,
            },
            {
              label: t("account.userId"),
              value: <span className="font-mono text-xs break-all">{user.id}</span>,
            },
          ]}
        />
      </DetailSection>
      {isOperator && (
        <DetailSection title={t("company.title")} icon={Building2}>
          <div className="flex flex-col gap-4">
            {waiting.isPending ? (
              <Skeleton className="h-24 w-full" />
            ) : c ? (
              <>
                <InlineAlert tone="info">{t("company.waiting")}</InlineAlert>
                <KeyValueGrid
                  items={[
                    { label: t("company.tradingName"), value: c.tradingName },
                    { label: t("company.legalName"), value: c.legalName },
                    { label: t("company.nif"), value: c.nif },
                    { label: t("company.imt"), value: c.imtLicenceNumber },
                    {
                      label: t("company.expires"),
                      value: c.licenceExpiresAt
                        ? format.date(c.licenceExpiresAt)
                        : t("company.noExpiry"),
                    },
                  ]}
                />
                <div>
                  <Button asChild size="sm">
                    <Link href={operatorHref(user.id)}>{t("company.review")}</Link>
                  </Button>
                </div>
              </>
            ) : (
              <p className="text-muted-foreground text-sm">{t("company.apiGap")}</p>
            )}
          </div>
        </DetailSection>
      )}
    </DetailPage>
  );
}

/** To this fleet's drivers. Hidden while it has none; the whole list when the fleet can't be told apart. */
function AssociationsLink({ userId }: { userId: string }) {
  const t = useTranslations("people.fleetManager");
  const operator = useQuery({
    queryKey: [...associationsKey, "operator-of", userId],
    queryFn: async () => ({ id: await operatorIdOfUser(userId) }),
    staleTime: 60_000,
  });
  if (!operator.data || operator.data.id === null) return null;
  const operatorId = operator.data.id;
  return (
    <Button asChild variant="outline">
      <Link href={operatorId ? associationsHref({ operatorId }) : "/drivers/associations"}>
        <Handshake aria-hidden />
        {t("associations")}
      </Link>
    </Button>
  );
}

/** To this fleet's assignments. The fleet is found as for its drivers (same cache). */
function AssignmentsLink({ userId }: { userId: string }) {
  const t = useTranslations("people.fleetManager");
  const operator = useQuery({
    queryKey: [...associationsKey, "operator-of", userId],
    queryFn: async () => ({ id: await operatorIdOfUser(userId) }),
    staleTime: 60_000,
  });
  if (!operator.data?.id) return null;
  return (
    <Button asChild variant="outline">
      <Link href={assignmentsHref({ operatorId: operator.data.id })}>
        <Link2 aria-hidden />
        {t("assignments")}
      </Link>
    </Button>
  );
}

/** To this fleet's drivers on Driver Eligibility (module 8 plan EA1). Hidden while the fleet is unknown. */
function EligibilityLink({ userId }: { userId: string }) {
  const t = useTranslations("people.fleetManager");
  const operator = useQuery({
    queryKey: [...associationsKey, "operator-of", userId],
    queryFn: async () => ({ id: await operatorIdOfUser(userId) }),
    staleTime: 60_000,
  });
  if (!operator.data?.id) return null;
  return (
    <Button asChild variant="outline">
      <Link href={eligibilityListHref(operator.data.id)}>
        <CircleGauge aria-hidden />
        {t("eligibility")}
      </Link>
    </Button>
  );
}

/** To this fleet's vehicles. Hidden while it has none; the whole list when the fleet can't be told apart. */
function VehiclesLink({ userId }: { userId: string }) {
  const t = useTranslations("people.fleetManager");
  const operator = useQuery({
    queryKey: [...vehiclesKey, "operator-of", userId],
    queryFn: async () => ({ id: await vehicleFleetOfUser(userId) }),
    staleTime: 60_000,
  });
  if (!operator.data || operator.data.id === null) return null;
  const operatorId = operator.data.id;
  return (
    <Button asChild variant="outline">
      <Link href={operatorId ? vehiclesHref(operatorId) : "/vehicles"}>
        <Car aria-hidden />
        {t("vehicles")}
      </Link>
    </Button>
  );
}
