"use client";

import { useQuery } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/badges/status-badge";
import { DetailHeader, KeyValueGrid } from "@/components/detail/detail-parts";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { DetailSkeleton, EmptyState, ErrorState } from "@/components/feedback/states";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { listAllUsers } from "@/services/people";
import { customersKey } from "./customers-live-list";

/**
 * One customer from the real API (admin_plan.md R12). No `GET /users/:id`:
 * the account comes from the cached customer list. View only — the API's
 * block is for drivers and operators; status changes wait for Q5.
 */
export function CustomerLiveDetail({ id }: { id: string }) {
  const t = useTranslations("people.customer");
  const tList = useTranslations("people.customers");
  const query = useQuery({ queryKey: customersKey, queryFn: () => listAllUsers("CUSTOMER") });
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
        <DetailHeader backHref="/customers" backLabel={t("back")} title={t("notFound")} />
        <EmptyState title={t("notFound")} description={t("notFoundBody")} />
      </div>
    );

  const c = user.customer;
  return (
    <div className="flex flex-col gap-6">
      <DetailHeader
        backHref="/customers"
        backLabel={t("back")}
        title={user.name}
        subtitle={user.name !== user.email ? user.email : undefined}
        badges={<StatusBadge kind="userAccount" value={user.accountStatus} />}
      />
      <InlineAlert tone="info">{t("viewOnly")}</InlineAlert>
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
        <Card>
          <CardHeader>
            <CardTitle>{t("riding.title")}</CardTitle>
          </CardHeader>
          <CardContent>
            <KeyValueGrid
              columns={1}
              items={[
                {
                  label: t("riding.rating"),
                  value:
                    c?.rating != null ? (
                      <span className="inline-flex items-center gap-1">
                        <Star aria-hidden className="size-3.5 fill-current text-amber-500" />
                        {t("riding.ratingValue", { rating: c.rating.toFixed(1) })}
                      </span>
                    ) : (
                      tList("noRating")
                    ),
                },
                { label: t("riding.rides"), value: String(c?.rides ?? 0) },
                { label: t("riding.address"), value: c?.homeAddress ?? "" },
              ]}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
