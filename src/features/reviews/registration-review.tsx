"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Check,
  ChevronRight,
  CircleCheck,
  CircleDot,
  ClipboardCheck,
  FileText,
  FileX,
  Lock,
  MapPin,
  UserRound,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/badges/status-badge";
import { KeyValueGrid } from "@/components/detail/detail-parts";
import { DetailPage, DetailSection } from "@/components/detail/food-detail";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { DetailSkeleton, EmptyState, ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { isServiceError } from "@/lib/service-error";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import {
  getRegistration,
  listDriverDocuments,
  type RegistrationDetail,
} from "@/services/registration-review";
import { BlockControl } from "./block-control";
import { useCompleteAction, useDocumentDecisions, useKycActions } from "./registration-decisions";
import { QualificationsSection } from "./qualifications-section";
import { RegistrationDocuments, driverDocumentsKey } from "./registration-documents";
import { registrationQueueKey } from "./registration-queue-card";

export const registrationKey = (id: string) => ["review", "registration", id] as const;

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

  const steps = stepsOf(d);

  return (
    <ReviewLayout detail={d} id={id} when={when}>
      <DetailSection
        title={t("documents.title")}
        icon={FileText}
        aside={
          <span className="text-sm text-gray-500">
            {t("steps.docsCount", { verified: steps.verified })}
          </span>
        }
      >
        <DocumentsWithDecisions detail={d} versions={versions} />
      </DetailSection>
      <MissingSection detail={d} />
      <QualificationsSection driverProfileId={d.driverProfileId} registrationId={r.id} />
      <DetailSection title={t("personal.title")} icon={UserRound}>
        <KeyValueGrid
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
            { label: t("personal.licenceNumber"), value: p.licenseNumber },
            { label: t("personal.licenceCategory"), value: p.licenseCategory },
            {
              label: t("personal.licenceIssued"),
              value: p.licenseIssueDate ? format.date(p.licenseIssueDate) : "",
            },
          ]}
        />
      </DetailSection>
      <DetailSection title={t("address.title")} icon={MapPin}>
        <KeyValueGrid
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
      </DetailSection>
      <ChecklistSection detail={d} />
    </ReviewLayout>
  );
}

/**
 * Food's detail card around the review: header, "Next step" line, and the
 * decisions in the bottom action row, in the guide's order.
 */
function ReviewLayout({
  detail: d,
  id,
  when,
  children,
}: {
  detail: RegistrationDetail;
  id: string;
  when?: string;
  children: React.ReactNode;
}) {
  const t = useTranslations("review.registration");
  const p = d.personalInfo;
  const complete = useCompleteAction(d);
  const kyc = useKycActions(d);
  return (
    <>
      <DetailPage
        back={{ href: "/drivers/requests", label: t("back") }}
        title={p.name || p.email}
        photoUrl={p.profilePicture}
        avatarText={p.name || p.email}
        lines={[p.name ? p.email : null, p.phone, when]}
        badges={
          <>
            <StatusBadge kind="registration" value={d.registration.status} />
            <StatusBadge kind="kyc" value={d.kycStatus} />
            <StatusBadge kind="userAccount" value={d.accountStatus} />
            {d.identityLocked && (
              <span
                className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-xs"
                title={t("identityLockedHint")}
              >
                <Lock aria-hidden className="size-3.5" />
                {t("identityLocked")}
              </span>
            )}
          </>
        }
        notice={<NextStep detail={d} />}
        actions={
          <>
            {complete.button}
            {kyc.buttons}
            <BlockControl
              userId={d.userId}
              name={p.name || p.email}
              accountStatus={d.accountStatus}
              module="drivers"
              invalidate={[registrationKey(id), [...registrationQueueKey]]}
            />
          </>
        }
      >
        {children}
      </DetailPage>
      {complete.dialog}
      {kyc.dialogs}
    </>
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
  const { actions, dialogs } = useDocumentDecisions({
    driverProfileId: detail.driverProfileId,
    registrationId: detail.registration.id,
  });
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

/**
 * Food has no step bar; one slim line keeps the guide's order visible:
 * what to do now, and the three steps as small dots.
 */
function NextStep({ detail: d }: { detail: RegistrationDetail }) {
  const t = useTranslations("review.registration");
  const s = stepsOf(d);
  const status = d.registration.status;
  if (d.kycStatus === "APPROVED" && status !== "COMPLETED")
    return <InlineAlert tone="warning">{t("outOfOrder")}</InlineAlert>;
  const steps = [
    { key: "documents", state: s.documents },
    { key: "complete", state: s.complete },
    { key: "kyc", state: s.kyc },
  ] as const;
  const now = steps.find((x) => x.state === "now");
  const text =
    status === "DRAFT"
      ? t("notSubmitted")
      : status === "CANCELLED"
        ? t("cancelled")
        : !now
          ? t("steps.allDone")
          : now.key === "documents"
            ? `${t("steps.documents")} · ${t("steps.docsCount", { verified: s.verified })}`
            : t(`steps.${now.key}`);
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-brand-100 bg-brand-50/70 px-4 py-2.5 text-sm md:flex-row md:items-center md:justify-between">
      <p>
        <span className="font-semibold text-primary">{t("steps.next")}: </span>
        {text}
      </p>
      <ol aria-label={t("steps.label")} className="flex flex-wrap items-center gap-1.5 text-xs">
        {steps.map((step, i) => (
          <li
            key={step.key}
            aria-current={step.state === "now" ? "step" : undefined}
            className="flex items-center gap-1.5"
          >
            {i > 0 && <ChevronRight aria-hidden className="size-3.5 text-gray-400" />}
            <span
              className={cn(
                "grid size-5 place-items-center rounded-full text-[0.7rem] font-semibold",
                step.state === "done" && "bg-green-500 text-white",
                step.state === "now" && "bg-primary text-primary-foreground",
                step.state === "later" && "bg-gray-200 text-gray-500",
              )}
            >
              {step.state === "done" ? <Check aria-hidden className="size-3" /> : i + 1}
            </span>
            <span className={step.state === "later" ? "text-gray-500" : "font-medium"}>
              {t(`steps.${step.key}`)}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** `completion.missingItems`, with document names and states translated. */
function MissingSection({ detail: d }: { detail: RegistrationDetail }) {
  const t = useTranslations("review.registration.missing");
  const tDoc = useTranslations("review.docType");
  const tState = useTranslations("status.documentState");
  if (d.registration.status === "COMPLETED") return null;
  const items = d.completion.missingItems;
  return (
    <DetailSection title={t("title")} icon={items.length ? CircleDot : CircleCheck}>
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
    </DetailSection>
  );
}

function ChecklistSection({ detail: d }: { detail: RegistrationDetail }) {
  const t = useTranslations("review.registration.checklist");
  const rows = [
    [t("personal"), d.checklist.personalInfoComplete],
    [t("address"), d.checklist.addressComplete],
    [t("documents"), d.checklist.documentsComplete],
  ] as const;
  return (
    <DetailSection title={t("title")} icon={ClipboardCheck}>
      <ul className="flex flex-col gap-2 text-sm">
        {rows.map(([label, ok]) => (
          <li key={label} className="flex items-center justify-between gap-3">
            <span>{label}</span>
            <StatusBadgeYesNo ok={ok} yes={t("yes")} no={t("no")} />
          </li>
        ))}
      </ul>
    </DetailSection>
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
