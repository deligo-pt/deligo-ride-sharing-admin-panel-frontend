"use client";

import { useQuery } from "@tanstack/react-query";
import { Car, Star, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/badges/status-badge";
import { KeyValueGrid } from "@/components/detail/detail-parts";
import { BackLink, DetailPage, DetailSection } from "@/components/detail/food-detail";
import { DetailSkeleton, EmptyState, ErrorState } from "@/components/feedback/states";

import { customersKey, customersQuery } from "./queries";
import { StatusControl } from "./status-control";

/**
 * One customer from the real API (admin_plan.md R12). No `GET /users/:id`:
 * the account comes from the cached customer list. Suspend / Reactivate /
 * Deactivate (plan PA1); there is no Block for customers.
 */
export function CustomerLiveDetail({ id }: { id: string }) {
  const t = useTranslations("people.customer");
  const tList = useTranslations("people.customers");
  const query = useQuery(customersQuery);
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
        <BackLink href="/customers" label={t("back")} />
        <EmptyState title={t("notFound")} description={t("notFoundBody")} />
      </div>
    );

  const c = user.customer;
  return (
    <DetailPage
      back={{ href: "/customers", label: t("back") }}
      title={user.name}
      avatarText={user.name}
      lines={[user.name !== user.email ? user.email : null, user.phone]}
      badges={<StatusBadge kind="userAccount" value={user.accountStatus} />}
      actions={
        <StatusControl
          userId={user.id}
          name={user.name}
          role={user.role}
          accountStatus={user.accountStatus}
          module="customers"
          invalidate={[customersKey]}
        />
      }
    >
      <DetailSection title={t("account.title")} icon={UserRound}>
        <KeyValueGrid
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
      </DetailSection>
      <DetailSection title={t("riding.title")} icon={Car}>
        <KeyValueGrid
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
      </DetailSection>
    </DetailPage>
  );
}
