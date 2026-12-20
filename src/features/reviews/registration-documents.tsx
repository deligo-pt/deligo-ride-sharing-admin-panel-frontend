"use client";

import { useState } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { ChevronDown, FileText, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/badges/status-badge";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import {
  isQualification,
  type DocumentRecord,
  type DriverDocumentType,
  type Paged,
  type RegistrationDetail,
} from "@/services/registration-review";
import { DocumentTile } from "./document-tile";
import { type ViewerFile } from "./file-viewer";

export const driverDocumentsKey = (driverProfileId: string) =>
  ["review", "driver-documents", driverProfileId] as const;

/** R5's buttons for one version; `latest` is the newest upload of its type. */
export type DecisionSlot = (record: DocumentRecord, latest: boolean) => React.ReactNode;

/**
 * The five driver documents (admin_plan.md R4): the registration's state for
 * each type, then every version from GET /driver-documents/drivers/:id,
 * newest first, with its files. `actions` (R5) renders the decision buttons
 * for one version.
 */
export function RegistrationDocuments({
  detail,
  versions,
  actions,
}: {
  detail: RegistrationDetail;
  versions: UseQueryResult<Paged<DocumentRecord>>;
  actions?: DecisionSlot;
}) {
  const t = useTranslations("review.registration.documents");
  const byType = new Map<string, DocumentRecord[]>();
  for (const record of versions.data?.items ?? []) {
    const list = byType.get(record.type) ?? [];
    list.push(record);
    byType.set(record.type, list);
  }
  for (const list of byType.values()) list.sort((x, y) => y.version - x.version);

  return (
    // Inside food's "Documents" section (design_plan.md X6b): one block per type.
    <div className="flex flex-col gap-4">
      <p className="text-sm text-gray-500">{t("hint")}</p>
      {versions.isError && <InlineAlert tone="danger">{t("loadFailed")}</InlineAlert>}
      <div className="grid gap-4 xl:grid-cols-2">
        {detail.documents.map((doc) => (
          <DocumentType
            key={doc.type}
            type={doc.type}
            state={doc.state}
            records={byType.get(doc.type) ?? []}
            loading={versions.isPending && versions.fetchStatus !== "idle"}
            actions={actions}
          />
        ))}
      </div>
    </div>
  );
}

/** One document type: its state, the newest version, the one in force, and older ones. */
export function DocumentType({
  type,
  state,
  records,
  loading,
  actions,
}: {
  type: DriverDocumentType;
  state: RegistrationDetail["documents"][number]["state"];
  records: DocumentRecord[];
  loading: boolean;
  actions?: DecisionSlot;
}) {
  const t = useTranslations("review.registration.documents");
  const tDoc = useTranslations("review.docType");
  const [showOlder, setShowOlder] = useState(false);
  const [latest, ...rest] = records;
  // While a replacement waits, the verified version stays in force: never hide it.
  const inForce = rest.find((r) => r.isCurrent);
  const older = rest.filter((r) => r !== inForce);

  return (
    <section className="rounded-lg border border-gray-200 bg-white" aria-label={tDoc(type)}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2.5">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <FileText aria-hidden className="size-4 text-primary" />
          {tDoc(type)}
        </h3>
        <StatusBadge kind="documentState" value={state} />
      </header>
      <div className="flex flex-col gap-3 p-3">
        {loading ? (
          <Skeleton className="h-16 w-full" />
        ) : !latest ? (
          <p className="text-muted-foreground text-sm">{t("noVersions")}</p>
        ) : (
          <>
            <Version record={latest} label={tDoc(type)} actions={actions} latest />
            {inForce && <Version record={inForce} label={tDoc(type)} actions={actions} muted />}
            {older.length > 0 && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  className="self-start"
                  aria-expanded={showOlder}
                  onClick={() => setShowOlder((v) => !v)}
                >
                  <ChevronDown
                    aria-hidden
                    className={cn("transition-transform", showOlder && "rotate-180")}
                  />
                  {t("olderVersions", { count: older.length })}
                </Button>
                {showOlder &&
                  older.map((record) => (
                    <Version
                      key={record.id}
                      record={record}
                      label={tDoc(type)}
                      actions={actions}
                      muted
                    />
                  ))}
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function Version({
  record: r,
  label,
  actions,
  muted = false,
  latest = false,
}: {
  record: DocumentRecord;
  label: string;
  actions?: DecisionSlot;
  muted?: boolean;
  latest?: boolean;
}) {
  const t = useTranslations("review.registration.documents");
  const tRole = useTranslations("review.fileRole");
  const format = useFormat();
  const roleLabel = (role: string) => {
    const key = role.toUpperCase() as "FRONT";
    return tRole.has(key) ? tRole(key) : role;
  };
  const certificate = isQualification(r.type);
  const facts: [string, string | null][] = [
    [t("number"), r.documentNumber],
    // A certificate shows its dates large, below.
    [t("issued"), r.issuedAt && !certificate ? format.date(r.issuedAt) : null],
    [t("expires"), r.expiresAt && !certificate ? format.date(r.expiresAt) : null],
    [t("submitted"), r.submittedAt ? format.dateTime(r.submittedAt) : null],
    [t("reviewed"), r.reviewedAt ? format.dateTime(r.reviewedAt) : null],
  ];

  return (
    <div className={cn("flex flex-col gap-2", muted && "border-t pt-3 opacity-80")}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium">{t("version", { version: r.version })}</span>
        <StatusBadge kind="documentRecord" value={r.status} />
        {r.isCurrent && <span className="text-muted-foreground text-xs">{t("current")}</span>}
        {r.isExpired && <span className="text-destructive text-xs">{t("expired")}</span>}
      </div>
      <dl className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {facts
          .filter(([, value]) => value)
          .map(([k, value]) => (
            <div key={k} className="whitespace-nowrap">
              <dt className="inline">{k}: </dt>
              <dd className="text-foreground inline break-words">{value}</dd>
            </div>
          ))}
      </dl>
      {certificate && (
        <dl className="grid grid-cols-2 gap-3 rounded-lg border border-brand-100 bg-brand-50/70 px-3 py-2">
          {(
            [
              [t("issued"), r.issuedAt, false],
              [t("expires"), r.expiresAt, r.isExpired],
            ] as const
          ).map(([k, value, bad]) => (
            <div key={k}>
              <dt className="text-xs text-gray-500">{k}</dt>
              <dd className={cn("text-base font-semibold", (bad || !value) && "text-destructive")}>
                {value ? format.date(value) : t("dateMissing")}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {r.rejectionReason && (
        <p className="text-sm">
          <span className="text-muted-foreground">{t("reason")}: </span>
          {r.rejectionReason}
        </p>
      )}
      {r.reconciliationRequired && (
        <InlineAlert tone="warning">
          <span className="inline-flex items-center gap-1.5">
            <TriangleAlert aria-hidden className="size-3.5" />
            {t("reconcile")}
            {r.reconciliationReason && `: ${r.reconciliationReason}`}
          </span>
        </InlineAlert>
      )}
      <div className="grid grid-cols-2 gap-3">
        {r.files.map((f) => {
          const file = toViewerFile(f, `${label} · ${roleLabel(f.role)}`);
          return (
            <DocumentTile
              key={f.id || f.legacyUrl}
              file={file}
              label={t("file", { role: roleLabel(f.role) })}
              autoPreview={latest}
            />
          );
        })}
      </div>
      {actions && <div className="flex flex-wrap justify-end gap-2">{actions(r, latest)}</div>}
    </div>
  );
}

/** One uploaded file as the viewer / tile takes it (old uploads keep a plain URL). */
export const toViewerFile = (f: DocumentRecord["files"][number], label: string): ViewerFile =>
  f.storage === "LEGACY" && f.legacyUrl
    ? { label, url: f.legacyUrl, mimeType: f.mimeType }
    : { label, fileId: f.id, legacyUrl: f.legacyUrl, mimeType: f.mimeType };
