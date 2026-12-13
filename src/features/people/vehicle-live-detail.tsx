"use client";

import { useQuery } from "@tanstack/react-query";
import { Car, ClipboardCheck, FileText, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/badges/status-badge";
import { KeyValueGrid } from "@/components/detail/detail-parts";
import { BackLink, DetailPage, DetailSection } from "@/components/detail/food-detail";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { DetailSkeleton, EmptyState, ErrorState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { useFormat } from "@/lib/use-format";

import { ExpiryText, humanize } from "./vehicles-live-list";
import { vehiclesQuery } from "./queries";

/**
 * One vehicle from the real API (admin_plan.md R14), found in the cached
 * list — `GET /vehicles/:id` is not deployed yet. Read only: the vehicle
 * review actions wait for the user's go-ahead.
 */
export function VehicleLiveDetail({ id }: { id: string }) {
  const t = useTranslations("people.vehicle");
  const format = useFormat();
  const query = useQuery(vehiclesQuery);
  const v = query.data?.find((x) => x.id === id);

  if (query.isPending) return <DetailSkeleton />;
  if (query.isError)
    return (
      <ErrorState
        error={query.error}
        title={t("loadFailed")}
        onRetry={() => void query.refetch()}
      />
    );
  if (!v)
    return (
      <div className="flex flex-col gap-4">
        <BackLink href="/vehicles" label={t("back")} />
        <EmptyState title={t("notFound")} description={t("notFoundBody")} />
      </div>
    );

  const now = query.dataUpdatedAt;
  const doc = (sent: boolean, until: string | null) => (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant={sent ? "success" : "neutral"} className="text-micro h-5">
        {t(sent ? "documents.sent" : "documents.notSent")}
      </Badge>
      <span className="text-muted-foreground text-sm">{t("documents.until")}:</span>
      <ExpiryText
        date={until}
        now={now}
        noDate={t("documents.noDate")}
        expired={t("documents.expired")}
      />
    </div>
  );

  return (
    <DetailPage
      back={{ href: "/vehicles", label: t("back") }}
      title={[v.brand, v.model].filter(Boolean).join(" ") || v.plate}
      icon={Car}
      lines={[
        <span key="plate" className="font-mono">
          {v.plate}
        </span>,
        v.driver?.name,
      ]}
      badges={<StatusBadge kind="vehicleStatus" value={v.status} />}
      notice={<InlineAlert tone="info">{t("review.readOnly")}</InlineAlert>}
    >
      <DetailSection title={t("vehicle.title")} icon={Car}>
        <KeyValueGrid
          columns={2}
          items={[
            {
              label: t("vehicle.make"),
              value: [v.brand, v.model].filter(Boolean).join(" "),
            },
            { label: t("vehicle.year"), value: v.year != null ? String(v.year) : "" },
            {
              label: t("vehicle.plate"),
              value: <span className="font-mono">{v.plate}</span>,
            },
            { label: t("vehicle.color"), value: v.color },
            { label: t("vehicle.type"), value: v.type },
            { label: t("vehicle.class"), value: humanize(v.vehicleClass) },
            {
              label: t("vehicle.capacity"),
              value: v.capacity != null ? String(v.capacity) : "",
            },
            {
              label: t("vehicle.photos"),
              value: v.photoCount
                ? t("vehicle.photosCount", { count: v.photoCount })
                : t("vehicle.noPhotos"),
            },
          ]}
        />
      </DetailSection>
      <DetailSection title={t("owner.title")} icon={UserRound}>
        <div className="flex flex-col gap-3">
          {v.driver ? (
            <>
              <KeyValueGrid items={[{ label: t("owner.driver"), value: v.driver.name }]} />
              <div>
                <Button asChild size="sm" variant="outline">
                  <Link href={`/drivers/${encodeURIComponent(v.driver.userId)}`}>
                    {t("owner.openDriver")}
                  </Link>
                </Button>
              </div>
            </>
          ) : v.operatorId ? (
            <KeyValueGrid
              items={[
                {
                  label: t("owner.operatorId"),
                  value: <span className="font-mono text-xs break-all">{v.operatorId}</span>,
                },
              ]}
            />
          ) : (
            <p className="text-muted-foreground text-sm">{t("owner.none")}</p>
          )}
        </div>
      </DetailSection>
      <DetailSection title={t("documents.title")} icon={FileText}>
        <KeyValueGrid
          items={[
            {
              label: t("documents.insurance"),
              value: doc(v.hasInsuranceDocument, v.insuranceUntil),
            },
            {
              label: t("documents.registration"),
              value: doc(v.hasRegistrationDocument, v.registrationUntil),
            },
          ]}
        />
      </DetailSection>
      <DetailSection title={t("review.title")} icon={ClipboardCheck}>
        <KeyValueGrid
          items={[
            {
              label: t("review.status"),
              value: <StatusBadge kind="vehicleStatus" value={v.status} />,
            },
            {
              label: t("review.reviewedAt"),
              value: v.reviewedAt ? format.dateTime(v.reviewedAt) : t("review.notReviewed"),
            },
            { label: t("review.note"), value: v.adminNote ?? "" },
            {
              label: t("review.added"),
              value: v.createdAt ? format.dateTime(v.createdAt) : "",
            },
            {
              label: t("review.updated"),
              value: v.updatedAt ? format.dateTime(v.updatedAt) : "",
            },
          ]}
        />
      </DetailSection>
    </DetailPage>
  );
}
