"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BadgeCheck,
  Car,
  ClipboardCheck,
  FileBadge,
  History,
  ImageOff,
  Images,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/badges/status-badge";
import { KeyValueGrid, Timeline, type TimelineItem } from "@/components/detail/detail-parts";
import { BackLink, DetailPage, DetailSection } from "@/components/detail/food-detail";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { DetailSkeleton, EmptyState, ErrorState, NoAccess } from "@/components/feedback/states";
import { usePermission } from "@/components/session/permissions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { OpenAssignmentLink } from "@/features/assignments/open-assignment-link";
import { Link } from "@/i18n/navigation";
import { vehicleDateState } from "@/lib/api/review-types";
import { inReview, statusActionsFor } from "@/lib/api/vehicle-review";
import type { VehicleDetail } from "@/lib/api/vehicle-types";
import { isServiceError } from "@/lib/service-error";
import { useFormat } from "@/lib/use-format";
import { fleetHref } from "./fleet-data";
import { vehicleQuery } from "./queries";
import { useVehicleDocumentName, VehicleDocuments } from "./vehicle-documents";
import { ReviewProgress, VehicleReviewActions } from "./vehicle-review";
import { VehicleStatusActions } from "./vehicle-status-actions";
import { humanize } from "./vehicles-live-list";

const TYPES = ["SUV", "Sedan", "Hatchback", "Micro", "Motorcycle", "PickupTruck"] as const;
const INSPECTION_TYPES = ["PERIODIC", "EXTRAORDINARY", "INITIAL", "OTHER"] as const;
const linkClass = "text-primary hover:underline";

/** One vehicle, its documents and history (module 6 plan VA2), its review (VA3) and status (VA4). */
export function VehicleLiveDetail({ id }: { id: string }) {
  const tPage = useTranslations("people.vehicle");
  const t = useTranslations("people.vehicle.detail");
  const tType = useTranslations("enums.vehicleType");
  const format = useFormat();
  const allowed = usePermission();
  const query = useQuery(vehicleQuery(id));
  const v = query.data;

  if (query.isPending) return <DetailSkeleton />;
  if (!v) {
    const code = isServiceError(query.error) ? query.error.code : null;
    return (
      <div className="flex flex-col gap-4">
        <BackLink href="/vehicles" label={tPage("back")} />
        {code === "NOT_FOUND" ? (
          <EmptyState title={tPage("notFound")} description={tPage("notFoundBody")} />
        ) : code === "FORBIDDEN" ? (
          <NoAccess />
        ) : (
          <ErrorState
            error={query.error}
            title={tPage("loadFailed")}
            onRetry={() => void query.refetch()}
          />
        )}
      </div>
    );
  }

  const mayReview = inReview(v) && allowed("vehicles", "approve");
  const mayChange = statusActionsFor(v).length > 0 && allowed("vehicles", "suspend");
  const day = (iso: string | null) => (iso ? format.date(iso) : "");
  const until = (iso: string | null) => (iso ? <Until date={iso} now={query.dataUpdatedAt} /> : "");
  const type = TYPES.find((x) => x === v.type);
  const inspection = INSPECTION_TYPES.find((x) => x === v.inspection.type);

  return (
    <DetailPage
      back={{ href: "/vehicles", label: tPage("back") }}
      title={[v.brand, v.model].filter(Boolean).join(" ") || v.plate}
      icon={Car}
      lines={[
        v.plate && (
          <span key="plate" className="font-mono">
            {v.plate}
          </span>
        ),
        v.fleet?.name,
      ]}
      badges={<StatusBadge kind="vehicleStatus" value={v.status} />}
      actions={
        (mayReview || mayChange) && (
          <>
            {mayChange && <VehicleStatusActions v={v} />}
            {mayReview && <VehicleReviewActions v={v} now={query.dataUpdatedAt} />}
          </>
        )
      }
      notice={
        <>
          <StatusNote v={v} />
          <ReviewProgress v={v} now={query.dataUpdatedAt} />
        </>
      }
    >
      <DetailSection title={t("vehicle")} icon={Car}>
        <KeyValueGrid
          items={[
            { label: t("type"), value: type ? tType(type) : humanize(v.type) },
            { label: t("class"), value: humanize(v.vehicleClass) },
            { label: t("year"), value: v.year !== null ? String(v.year) : "" },
            { label: t("colour"), value: v.color },
            { label: t("seats"), value: v.capacity !== null ? String(v.capacity) : "" },
            { label: t("vin"), value: v.vin && <span className="font-mono">{v.vin}</span> },
            { label: t("added"), value: day(v.createdAt) },
            { label: t("submitted"), value: day(v.submittedAt) },
            ...(v.status === "APPROVED"
              ? [{ label: t("approved"), value: day(v.approvedAt) }]
              : []),
            ...(v.reviewedAt ? [{ label: t("reviewed"), value: day(v.reviewedAt) }] : []),
          ]}
        />
      </DetailSection>

      <PeopleSection v={v} />

      <VehicleDocuments v={v} now={query.dataUpdatedAt} />

      <DetailSection title={t("registration")} icon={FileBadge}>
        <KeyValueGrid
          items={[
            { label: t("number"), value: v.registration.number },
            { label: t("authority"), value: v.registration.authority },
            { label: t("issued"), value: day(v.registration.date) },
            { label: t("until"), value: until(v.until.registration) },
          ]}
        />
      </DetailSection>
      <DetailSection title={t("insurance")} icon={ShieldCheck}>
        <KeyValueGrid
          items={[
            { label: t("insurer"), value: v.insurance.provider },
            { label: t("policy"), value: v.insurance.policy },
            { label: t("start"), value: day(v.insurance.start) },
            { label: t("until"), value: until(v.until.insurance) },
          ]}
        />
      </DetailSection>
      <DetailSection title={t("inspection")} icon={ClipboardCheck}>
        <KeyValueGrid
          items={[
            {
              label: t("inspectionType"),
              value: inspection
                ? tPage(`inspectionType.${inspection}`)
                : humanize(v.inspection.type),
            },
            { label: t("inspectionDate"), value: day(v.inspection.date) },
            { label: t("until"), value: until(v.until.inspection) },
          ]}
        />
      </DetailSection>
      <DetailSection title={t("licences")} icon={BadgeCheck}>
        <KeyValueGrid
          items={[
            { label: t("imtNumber"), value: v.imt.number },
            { label: t("imtDate"), value: day(v.imt.date) },
            { label: t("tvdeNumber"), value: v.tvde.number },
            { label: t("tvdeDate"), value: day(v.tvde.date) },
            { label: t("tvdeUntil"), value: until(v.until.tvde) },
          ]}
        />
      </DetailSection>

      <DetailSection title={t("photos")} icon={Images}>
        {v.photos.length ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {v.photos.map((url, i) => (
              <li key={url}>
                <Photo url={url} alt={t("photo", { n: i + 1 })} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{t("noPhotos")}</p>
        )}
      </DetailSection>

      <DetailSection title={t("history")} icon={History}>
        <HistoryList v={v} />
      </DetailSection>
    </DetailPage>
  );
}

/** A date with "Ends soon" or "Ended" beside it. */
function Until({ date, now }: { date: string; now: number }) {
  const t = useTranslations("people.vehicles.end");
  const format = useFormat();
  const state = vehicleDateState(date, now);
  return (
    <span className="flex flex-wrap items-center gap-2">
      {format.date(date)}
      {state !== "ok" && (
        <Badge variant={state === "ended" ? "danger" : "warning"}>{t(state)}</Badge>
      )}
    </span>
  );
}

const NOTES = {
  DRAFT: "info",
  REJECTED: "danger",
  EXPIRED: "danger",
  SUSPENDED: "danger",
  DEACTIVATED: "info",
} as const;

/** What the status means, with the reason when there is one. */
function StatusNote({ v }: { v: VehicleDetail }) {
  const t = useTranslations("people.vehicle");
  const status = (Object.keys(NOTES) as (keyof typeof NOTES)[]).find((s) => s === v.status);
  if (!status) return null;
  // An earlier reason stays on the vehicle, so only the one of this status counts.
  const reason = {
    DRAFT: "",
    EXPIRED: "",
    REJECTED: v.reasons.rejected,
    SUSPENDED: v.reasons.suspended,
    DEACTIVATED: v.reasons.deactivated,
  }[status];
  return (
    <InlineAlert tone={NOTES[status]}>
      {t(`notes.${status}`)}
      {reason && (
        <>
          {" "}
          <span className="font-medium">{t("detail.reason")}:</span> {reason}
        </>
      )}
    </InlineAlert>
  );
}

function PeopleSection({ v }: { v: VehicleDetail }) {
  const t = useTranslations("people.vehicle.who");
  const fleet = v.fleet && (v.fleet.name || v.fleet.id);
  return (
    <DetailSection title={t("title")} icon={UserRound}>
      <KeyValueGrid
        items={[
          {
            label: t("fleet"),
            value: v.fleet?.userId ? (
              <Link href={fleetHref(v.fleet.userId)} className={linkClass}>
                {fleet}
              </Link>
            ) : (
              (fleet ?? "")
            ),
          },
          {
            label: t("driver"),
            value: !v.driver ? (
              t("noDriver")
            ) : v.driver.userId ? (
              <span className="flex flex-col items-start gap-0.5">
                <Link
                  href={`/drivers/${encodeURIComponent(v.driver.userId)}`}
                  className={linkClass}
                >
                  {v.driver.name}
                </Link>
                <OpenAssignmentLink vehicleId={v.id} />
              </span>
            ) : (
              <span className="flex flex-col items-start gap-0.5">
                {v.driver.name}
                <OpenAssignmentLink vehicleId={v.id} />
              </span>
            ),
          },
          { label: t("addedBy"), value: v.createdBy },
          { label: t("reviewedBy"), value: v.reviewedBy },
        ]}
      />
    </DetailSection>
  );
}

function Photo({ url, alt }: { url: string; alt: string }) {
  const t = useTranslations("people.vehicle.detail");
  const [broken, setBroken] = useState(false);
  if (broken)
    return (
      <div className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-2 text-center text-xs text-muted-foreground">
        <ImageOff aria-hidden className="size-5" />
        {t("photoFailed")}
      </div>
    );
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- remote photo of any host */}
      <img
        src={url}
        alt={alt}
        onError={() => setBroken(true)}
        className="aspect-[4/3] w-full rounded-lg border object-cover"
      />
    </a>
  );
}

const EVENTS = [
  "CREATED",
  "UPDATED",
  "SUBMITTED",
  "RESUBMITTED",
  "APPROVED",
  "REJECTED",
  "SUSPENDED",
  "REINSTATED",
  "DEACTIVATED",
  "REACTIVATED",
  "EXPIRED",
  "DOCUMENT_ADDED",
  "DOCUMENT_REPLACED",
  "DOCUMENT_UNDER_REVIEW",
  "DOCUMENT_VERIFIED",
  "DOCUMENT_REJECTED",
  "DOCUMENT_EXPIRED",
  "DOCUMENT_RESUBMISSION_REQUIRED",
] as const;
const GOOD = ["APPROVED", "REINSTATED", "DOCUMENT_VERIFIED"];
const BAD = [
  "REJECTED",
  "SUSPENDED",
  "DEACTIVATED",
  "EXPIRED",
  "DOCUMENT_REJECTED",
  "DOCUMENT_EXPIRED",
];
const FIRST_EVENTS = 8;

function HistoryList({ v }: { v: VehicleDetail }) {
  const t = useTranslations("people.vehicle.event");
  const tDetail = useTranslations("people.vehicle.detail");
  const tSide = useTranslations("people.vehicle.side");
  const nameOf = useVehicleDocumentName();
  const [all, setAll] = useState(false);
  const items = (all ? v.history : v.history.slice(0, FIRST_EVENTS)).map((h, i): TimelineItem => {
    // The API files "send a new one" under DOCUMENT_REJECTED.
    const action =
      h.toDocumentStatus === "RESUBMISSION_REQUIRED" ? "DOCUMENT_RESUBMISSION_REQUIRED" : h.action;
    const known = EVENTS.find((e) => e === action);
    const title = known ? t(known) : humanize(action);
    return {
      id: h.id || String(i),
      at: h.at ?? "",
      by: h.by ? `${h.by} (${tSide(h.side)})` : tSide(h.side),
      tone: GOOD.includes(action) ? "success" : BAD.includes(action) ? "danger" : "default",
      title: h.document ? `${title}: ${nameOf(h.document)}` : title,
      description: h.reason || undefined,
    };
  });
  return (
    <div className="flex flex-col items-start gap-4 pl-1.5">
      <Timeline items={items} emptyLabel={tDetail("noHistory")} />
      {!all && v.history.length > FIRST_EVENTS && (
        <Button variant="outline" size="sm" onClick={() => setAll(true)}>
          {tDetail("showAll", { total: v.history.length })}
        </Button>
      )}
    </div>
  );
}
