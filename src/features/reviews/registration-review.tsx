"use client";

import { useQuery } from "@tanstack/react-query";
import { Check, CircleDot, FileX, Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/badges/status-badge";
import { DetailHeader, KeyValueGrid } from "@/components/detail/detail-parts";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { DetailSkeleton, EmptyState, ErrorState } from "@/components/feedback/states";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { isServiceError } from "@/lib/service-error";
import { useFormat } from "@/lib/use-format";
import { cn, initials } from "@/lib/utils";
import {
  getRegistration,
  listDriverDocuments,
  type RegistrationDetail,
} from "@/services/registration-review";
import { BlockControl } from "./block-control";
import { CompleteCard, KycCard, useDocumentDecisions } from "./registration-decisions";
import { RegistrationDocuments } from "./registration-documents";
import { registrationQueueKey } from "./registration-queue-card";

export const registrationKey = (id: string) => ["review", "registration", id] as const;
export const driverDocumentsKey = (driverProfileId: string) =>
  ["review", "driver-documents", driverProfileId] as const;

/**
 * One driver registration (admin_plan.md R4, guide §3–§4): who, where, the
 * checklist, the five documents with every version, and what is still
 * missing. The decisions (R5) follow the guide's order: documents → complete → KYC.
 */
export function RegistrationReview({ id }: { id: string }) {
  const t = useTranslations("review.registration");
  const format = useFormat();
  const query = useQuery({ queryKey: registrationKey(id), queryFn: () => getRegistration(id) });
  const driverProfileId = query.data?.driverProfileId ?? "";
  const versions = useQuery({
    queryKey: driverDocumentsKey(driverProfileId),
    queryFn: () => listDriverDocuments(driverProfileId, { limit: 100 }),
    enabled: !!driverProfileId,
  });

  if (query.isPending) return <DetailSkeleton />;
  if (query.isError) {
    if (isServiceError(query.error) && query.error.code === "NOT_FOUND")
      return (
        <EmptyState
          icon={FileX}
          title={t("notFound")}
          action={
            <Button variant="outline" size="sm" asChild>
              <Link href="/drivers/requests">{t("back")}</Link>
            </Button>
          }
        />
      );
    return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  }

  const d = query.data;
  const r = d.registration;
  const p = d.personalInfo;
  const a = d.address;
  const when = r.completedAt
    ? t("completedAt", { date: format.dateTime(r.completedAt) })
    : r.submittedAt
      ? t("submittedAt", { date: format.dateTime(r.submittedAt) })
      : r.createdAt
        ? t("createdAt", { date: format.dateTime(r.createdAt) })
        : undefined;

  return (
    <div className="flex flex-col gap-6">
      <DetailHeader
        backHref="/drivers/requests"
        backLabel={t("back")}
        title={
          <span className="flex items-center gap-3">
            <Avatar className="size-12">
              {p.profilePicture && <AvatarImage src={p.profilePicture} alt="" />}
              <AvatarFallback className="bg-accent font-semibold text-accent-foreground">
                {initials(p.name || "?")}
              </AvatarFallback>
            </Avatar>
            <span className="truncate">{p.name || p.email}</span>
          </span>
        }
        subtitle={when}
        actions={
          <BlockControl
            userId={d.userId}
            name={p.name || p.email}
            accountStatus={d.accountStatus}
            module="drivers"
            invalidate={[registrationKey(id), [...registrationQueueKey]]}
          />
        }
        badges={
          <>
            <StatusBadge kind="registration" value={r.status} />
            <StatusBadge kind="kyc" value={d.kycStatus} />
            <StatusBadge kind="userAccount" value={d.accountStatus} />
            {d.identityLocked && (
              <span
                className="text-muted-foreground inline-flex items-center gap-1 text-xs"
                title={t("identityLockedHint")}
              >
                <Lock aria-hidden className="size-3.5" />
                {t("identityLocked")}
              </span>
            )}
          </>
        }
      />

      <StepBar detail={d} />
      <StateNotes detail={d} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="flex min-w-0 flex-col gap-6">
          <DocumentsWithDecisions detail={d} versions={versions} />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <MissingCard detail={d} />
          <CompleteCard detail={d} />
          <KycCard detail={d} />
          <Card>
            <CardHeader>
              <CardTitle>{t("personal.title")}</CardTitle>
            </CardHeader>
            <CardContent>
              <KeyValueGrid
                columns={1}
                items={[
                  { label: t("personal.firstName"), value: p.firstName },
                  { label: t("personal.lastName"), value: p.lastName },
                  { label: t("personal.email"), value: p.email },
                  { label: t("personal.phone"), value: p.phone },
                  {
                    label: t("personal.dateOfBirth"),
                    value: p.dateOfBirth ? format.date(p.dateOfBirth) : "",
                  },
                  { label: t("personal.nationality"), value: p.nationality },
                  { label: t("personal.nif"), value: p.nif },
                  { label: t("personal.imt"), value: p.imtDriverRegistrationNumber },
                ]}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{t("address.title")}</CardTitle>
            </CardHeader>
            <CardContent>
              <KeyValueGrid
                columns={1}
                items={[
                  {
                    label: t("address.street"),
                    value: [a.streetName, a.buildingNumber].filter(Boolean).join(", "),
                  },
                  { label: t("address.line2"), value: a.addressLine2 },
                  { label: t("address.postalCode"), value: a.postalCode },
                  { label: t("address.city"), value: a.city },
                  { label: t("address.municipality"), value: a.municipality },
                  { label: t("address.district"), value: a.district },
                  { label: t("address.country"), value: a.countryCode },
                ]}
              />
            </CardContent>
          </Card>
          <ChecklistCard detail={d} />
        </div>
      </div>
    </div>
  );
}

/** The documents card with R5's per-version buttons and their dialogs. */
function DocumentsWithDecisions({
  detail,
  versions,
}: {
  detail: RegistrationDetail;
  versions: React.ComponentProps<typeof RegistrationDocuments>["versions"];
}) {
  const { actions, dialogs } = useDocumentDecisions(detail);
  return (
    <>
      <RegistrationDocuments detail={detail} versions={versions} actions={actions} />
      {dialogs}
    </>
  );
}

type StepState = "done" | "now" | "later";

/** Where the review stands, in the guide's order: documents → complete → KYC. */
export function stepsOf(d: RegistrationDetail): {
  documents: StepState;
  complete: StepState;
  kyc: StepState;
  verified: number;
} {
  const verified = d.documents.filter((x) => x.state === "VERIFIED").length;
  const docsDone = verified === d.documents.length;
  const completed = d.registration.status === "COMPLETED";
  const kycDone = d.kycStatus === "APPROVED";
  return {
    verified,
    documents: docsDone ? "done" : "now",
    complete: completed ? "done" : docsDone ? "now" : "later",
    kyc: kycDone ? "done" : completed ? "now" : "later",
  };
}

function StepBar({ detail }: { detail: RegistrationDetail }) {
  const t = useTranslations("review.registration.steps");
  const s = stepsOf(detail);
  const steps = [
    { key: "documents", state: s.documents, extra: t("docsCount", { verified: s.verified }) },
    { key: "complete", state: s.complete, extra: null },
    { key: "kyc", state: s.kyc, extra: null },
  ] as const;
  return (
    <ol aria-label={t("label")} className="grid gap-2 sm:grid-cols-3">
      {steps.map((step, i) => (
        <li
          key={step.key}
          aria-current={step.state === "now" ? "step" : undefined}
          className={cn(
            "flex items-center gap-3 rounded-lg border p-3",
            step.state === "now" && "border-primary bg-accent/40",
            step.state === "later" && "opacity-70",
          )}
        >
          <span
            className={cn(
              "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
              step.state === "done" && "bg-success text-white",
              step.state === "now" && "bg-primary text-primary-foreground",
              step.state === "later" && "bg-muted text-muted-foreground",
            )}
          >
            {step.state === "done" ? <Check aria-hidden className="size-4" /> : i + 1}
          </span>
          <div className="min-w-0">
            <div className="text-sm font-medium">{t(step.key)}</div>
            <div className="text-muted-foreground text-xs">
              {t(step.state)}
              {step.extra && ` · ${step.extra}`}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

function StateNotes({ detail: d }: { detail: RegistrationDetail }) {
  const t = useTranslations("review.registration");
  const status = d.registration.status;
  if (status === "DRAFT") return <InlineAlert tone="info">{t("notSubmitted")}</InlineAlert>;
  if (status === "CANCELLED") return <InlineAlert tone="info">{t("cancelled")}</InlineAlert>;
  if (d.kycStatus === "APPROVED" && status !== "COMPLETED")
    return <InlineAlert tone="warning">{t("outOfOrder")}</InlineAlert>;
  return null;
}

/** `completion.missingItems`, with document names and states translated. */
function MissingCard({ detail: d }: { detail: RegistrationDetail }) {
  const t = useTranslations("review.registration.missing");
  const tDoc = useTranslations("review.docType");
  const tState = useTranslations("status.documentState");
  if (d.registration.status === "COMPLETED") return null;
  const items = d.completion.missingItems;
  return (
    <Card className={items.length ? "border-warning/40" : "border-success/40"}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {items.length ? (
            <CircleDot aria-hidden className="text-warning size-4" />
          ) : (
            <Check aria-hidden className="text-success size-4" />
          )}
          {t("title")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm">{t("ready")}</p>
        ) : (
          <ul className="flex list-disc flex-col gap-1 ps-4 text-sm">
            {items.map((item, i) => {
              const doc = /^documents\.([A-Z_]+)$/.exec(item.path)?.[1];
              const known = d.documents.find((x) => x.type === doc);
              let text = item.message;
              if (doc && known && known.type !== "UNKNOWN")
                text = t("document", { name: tDoc(known.type), state: tState(known.state) });
              else if (item.path === "kyc") text = t("kyc");
              return <li key={`${item.path}-${i}`}>{text}</li>;
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function ChecklistCard({ detail: d }: { detail: RegistrationDetail }) {
  const t = useTranslations("review.registration.checklist");
  const rows = [
    [t("personal"), d.checklist.personalInfoComplete],
    [t("address"), d.checklist.addressComplete],
    [t("documents"), d.checklist.documentsComplete],
  ] as const;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-2 text-sm">
          {rows.map(([label, ok]) => (
            <li key={label} className="flex items-center justify-between gap-3">
              <span>{label}</span>
              <StatusBadgeYesNo ok={ok} yes={t("yes")} no={t("no")} />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function StatusBadgeYesNo({ ok, yes, no }: { ok: boolean; yes: string; no: string }) {
  return (
    <span
      className={cn(
        "rounded-4xl px-2 py-0.5 text-xs font-medium",
        ok ? "bg-success-soft text-success" : "bg-warning-soft text-warning",
      )}
    >
      {ok ? yes : no}
    </span>
  );
}
