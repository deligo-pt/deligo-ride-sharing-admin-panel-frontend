"use client";

import { useState } from "react";
import { Eye, FileText } from "lucide-react";
import { useTranslations } from "next-intl";
import { DetailSection } from "@/components/detail/food-detail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FileViewerDialog } from "@/features/reviews/file-viewer";
import { ReasonDialog } from "@/features/reviews/reason-dialog";
import {
  DOCUMENT_CATEGORIES,
  vehicleDocumentGroups,
  type VehicleDetail,
  type VehicleDocument,
} from "@/lib/api/vehicle-types";
import { useFormat } from "@/lib/use-format";
import { getVehicleFileLink } from "@/services/people";
import { DocumentReview } from "./vehicle-review";
import { humanize } from "./vehicles-live-list";

const TONE = {
  SUBMITTED: "info",
  UNDER_REVIEW: "info",
  VERIFIED: "success",
  REJECTED: "danger",
  RESUBMISSION_REQUIRED: "warning",
  EXPIRED: "danger",
  SUPERSEDED: "neutral",
} as const;

function DocumentBadge({ d }: { d: VehicleDocument }) {
  const t = useTranslations("people.vehicle.doc");
  // An old version stays "Replaced", even after its date has passed.
  if (d.current && d.expired) return <Badge variant="danger">{t("expired")}</Badge>;
  const known = (Object.keys(TONE) as (keyof typeof TONE)[]).find((s) => s === d.status);
  return known ? (
    <Badge variant={TONE[known]}>{t(`status.${known}`)}</Badge>
  ) : (
    <Badge variant="neutral">{humanize(d.status)}</Badge>
  );
}

/** "Insurance certificate", or the fleet's own name for another document. */
export function useVehicleDocumentName() {
  const t = useTranslations("people.vehicle.doc.category");
  return (d: { category: string; label?: string }) => {
    if (d.label) return d.label;
    const known = DOCUMENT_CATEGORIES.find((c) => c === d.category);
    return known ? t(known) : humanize(d.category);
  };
}

/** Every document of a vehicle and its earlier versions (module 6 plan VA2). */
export function VehicleDocuments({ v, now }: { v: VehicleDetail; now: number }) {
  const t = useTranslations("people.vehicle.doc");
  const nameOf = useVehicleDocumentName();
  const { mandatory, others, earlier } = vehicleDocumentGroups(v.documents);
  return (
    <DetailSection title={t("title")} icon={FileText}>
      <ul className="flex flex-col divide-y">
        {mandatory.map(({ category, document }) =>
          document ? (
            <Row key={category} v={v} d={document} now={now} />
          ) : (
            <li key={category} className="flex flex-wrap items-center gap-2 py-3">
              <span className="text-sm font-medium">{nameOf({ category })}</span>
              <Badge variant="neutral">{t("missing")}</Badge>
            </li>
          ),
        )}
        {others.map((d) => (
          <Row key={d.id} v={v} d={d} now={now} />
        ))}
      </ul>
      {earlier.length > 0 && (
        <details className="mt-2 border-t pt-3">
          <summary className="w-fit cursor-pointer rounded-md text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
            {t("earlier", { total: earlier.length })}
          </summary>
          <ul className="flex flex-col divide-y">
            {earlier.map((d) => (
              <Row key={d.id} v={v} d={d} now={now} />
            ))}
          </ul>
        </details>
      )}
    </DetailSection>
  );
}

function Row({ v, d, now }: { v: VehicleDetail; d: VehicleDocument; now: number }) {
  const t = useTranslations("people.vehicle.doc");
  const format = useFormat();
  const name = useVehicleDocumentName()(d);
  const facts = [
    d.number && `${t("number")}: ${d.number}`,
    d.issuedAt && `${t("issued")}: ${format.date(d.issuedAt)}`,
    d.expiresAt && `${t("until")}: ${format.date(d.expiresAt)}`,
    d.version > 1 || !d.current ? t("version", { n: d.version }) : "",
  ].filter(Boolean);
  return (
    <li className="flex items-start justify-between gap-3 py-3">
      <div className="flex min-w-0 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium break-words">{name}</span>
          <DocumentBadge d={d} />
        </span>
        {facts.length > 0 && (
          <span className="text-xs break-words text-muted-foreground">{facts.join(" · ")}</span>
        )}
        {d.reason && (
          <span className="text-sm break-words">
            <span className="font-medium">{t("reason")}:</span> {d.reason}
          </span>
        )}
        <DocumentReview v={v} d={d} now={now} />
      </div>
      <OpenFile vehicleId={v.id} documentId={d.id} name={name} />
    </li>
  );
}

/** Asks why, then shows the file. The reason goes to DeliGo's log with every link. */
function OpenFile({
  vehicleId,
  documentId,
  name,
}: {
  vehicleId: string;
  documentId: string;
  name: string;
}) {
  const t = useTranslations("people.vehicle.file");
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="shrink-0"
        aria-label={`${t("open")}: ${name}`}
        onClick={() => setAsking(true)}
      >
        <Eye aria-hidden />
        {t("open")}
      </Button>
      {/* Mounted only while asking, so it starts empty each time. */}
      {asking && (
        <ReasonDialog
          open
          needsReason
          title={t("title", { name })}
          description={t("body")}
          reasonHint={t("hint")}
          confirmLabel={t("confirm")}
          onConfirm={(values) => {
            setAsking(false);
            setReason(values.reason);
          }}
          onClose={() => setAsking(false)}
        />
      )}
      <FileViewerDialog
        file={{ label: name, fileId: documentId }}
        open={!!reason}
        getLink={() => getVehicleFileLink({ id: vehicleId, documentId, reason })}
        onClose={() => setReason("")}
      />
    </>
  );
}
