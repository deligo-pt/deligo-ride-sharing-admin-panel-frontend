"use client";

import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/badges/status-badge";
import { DetailHeader, KeyValueGrid } from "@/components/detail/detail-parts";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { DetailSkeleton, EmptyState, ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { useFormat } from "@/lib/use-format";
import { BlockControl } from "@/features/reviews/block-control";
import { operatorQueueKey } from "@/features/reviews/operator-review-card";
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
      <div className="flex flex-col gap-6">
        <DetailHeader backHref="/fleet-managers" backLabel={t("back")} title={t("notFound")} />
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
    <div className="flex flex-col gap-6">
      <DetailHeader
        backHref="/fleet-managers"
        backLabel={t("back")}
        title={c?.tradingName || user.name}
        subtitle={roleLabel}
        badges={<StatusBadge kind="userAccount" value={user.accountStatus} />}
        actions={
          isOperator ? (
            <BlockControl
              userId={user.id}
              name={c?.tradingName || user.name}
              accountStatus={user.accountStatus}
              module="fleet"
              invalidate={[fleetKey, operatorQueueKey]}
            />
          ) : undefined
        }
      />
      {!isOperator && <InlineAlert tone="info">{t("fleetRole")}</InlineAlert>}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("account.title")}</CardTitle>
          </CardHeader>
          <CardContent>
            <KeyValueGrid
              columns={1}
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
          </CardContent>
        </Card>
        {isOperator && (
          <Card>
            <CardHeader>
              <CardTitle>{t("company.title")}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {waiting.isPending ? (
                <Skeleton className="h-24 w-full" />
              ) : c ? (
                <>
                  <InlineAlert tone="info">{t("company.waiting")}</InlineAlert>
                  <KeyValueGrid
                    columns={1}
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
                      <Link href="/fleet-managers/requests">{t("company.review")}</Link>
                    </Button>
                  </div>
                </>
              ) : (
                <p className="text-muted-foreground text-sm">{t("company.apiGap")}</p>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
