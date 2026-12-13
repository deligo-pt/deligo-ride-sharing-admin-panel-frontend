"use client";

import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Building2, CalendarClock, Check, FileText, FileX, UserRound, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { StatusBadge } from "@/components/badges/status-badge";
import { KeyValueGrid } from "@/components/detail/detail-parts";
import { DetailPage, DetailSection } from "@/components/detail/food-detail";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { DetailSkeleton, EmptyState, ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useServiceMutation } from "@/hooks/queries/use-service-mutation";
import { Link, useRouter } from "@/i18n/navigation";
import { useFormat } from "@/lib/use-format";
import {
  acceptOperator,
  listOperatorApplicants,
  rejectOperator,
  setOperatorLicenceExpiry,
  type OperatorApplicant,
} from "@/services/registration-review";
import { BlockControl } from "./block-control";
import { DocumentTile } from "./document-tile";
import { operatorQueueKey, operatorTitle } from "./operator-review-card";
import { QUEUE_LIMIT } from "./queue-search";
import { ReasonDialog } from "./reason-dialog";
import { useReviewProblem, type ReviewProblem } from "./review-problem";
import { ReviewProblemAlert } from "./review-problem-alert";

const BACK = "/fleet-managers/requests" as const;
export const operatorHref = (userId: string) => `${BACK}/${encodeURIComponent(userId)}` as const;

/**
 * One fleet manager's (TVDE operator's) application as a full page, like
 * food's Fleet Manager details (design_plan.md X6b; was a side panel,
 * admin_plan.md R2, guide §7): company and contact, documents, the IMT
 * licence expiry, then Approve or Reject as a whole.
 *
 * The API has no single-operator read, so the page uses the queue list (the
 * same request as the Pending Approvals page, so it is usually cached).
 */
export function OperatorReviewPage({ userId }: { userId: string }) {
  const t = useTranslations("review.operator");
  const query = useQuery({
    queryKey: [...operatorQueueKey, "all"],
    queryFn: () => listOperatorApplicants(1, QUEUE_LIMIT),
  });
  if (query.isPending) return <DetailSkeleton />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const operator = query.data.items.find((o) => o.userId === userId);
  if (!operator)
    return (
      <EmptyState
        icon={FileX}
        title={t("panel.notFound")}
        action={
          <Button variant="outline" size="sm" asChild>
            <Link href={BACK}>{t("panel.back")}</Link>
          </Button>
        }
      />
    );
  return <OperatorReview operator={operator} />;
}

function OperatorReview({ operator: o }: { operator: OperatorApplicant }) {
  const t = useTranslations("review.operator");
  const format = useFormat();
  const router = useRouter();
  const problemOf = useReviewProblem();
  const [dialog, setDialog] = useState<null | "approve" | "reject">(null);
  const [problem, setProblem] = useState<ReviewProblem | null>(null);
  const c = o.company;
  const name = operatorTitle(o);

  const closeDialog = () => {
    setDialog(null);
    setProblem(null);
  };
  // A decided operator leaves the queue, so go back to it.
  const decided = (message: string) => {
    toast.success(message);
    closeDialog();
    router.push(BACK);
  };
  const onError = (error: unknown) => setProblem(problemOf(error));
  const accept = useServiceMutation({
    mutationFn: (v: { userId: string; name: string }) => acceptOperator(v.userId),
    invalidate: [operatorQueueKey],
    onSuccess: (_d, v) => decided(t("approved", { name: v.name })),
    onError,
  });
  const reject = useServiceMutation({
    mutationFn: (v: { userId: string; name: string; reason: string }) =>
      rejectOperator({ userId: v.userId, reason: v.reason }),
    invalidate: [operatorQueueKey],
    onSuccess: (_d, v) => decided(t("rejected", { name: v.name })),
    onError,
  });
  const busy = accept.isPending || reject.isPending;
  const docLabel = (type: string) => {
    const key = `doc.${type}` as Parameters<typeof t>[0];
    return t.has(key) ? t(key) : type;
  };

  return (
    <>
      <DetailPage
        back={{ href: BACK, label: t("panel.back") }}
        title={name}
        photoUrl={c.photoUrl}
        avatarText={name}
        icon={Building2}
        lines={[
          c.contactEmail || o.email,
          c.contactPhone || o.phone,
          c.submittedAt ? t("panel.submittedAt", { date: format.dateTime(c.submittedAt) }) : null,
        ]}
        badges={
          <>
            <StatusBadge kind="operator" value={c.status} />
            <StatusBadge kind="userAccount" value={o.accountStatus} />
          </>
        }
        notice={<InlineAlert tone="info">{t("panel.apiGap")}</InlineAlert>}
        actions={
          <>
            <Button variant="success" onClick={() => setDialog("approve")} disabled={busy}>
              <Check aria-hidden />
              {t("approve")}
            </Button>
            <Button variant="destructive" onClick={() => setDialog("reject")} disabled={busy}>
              <X aria-hidden />
              {t("reject")}
            </Button>
            <BlockControl
              userId={o.userId}
              name={name}
              accountStatus={o.accountStatus}
              module="fleet"
              invalidate={[operatorQueueKey]}
            />
          </>
        }
      >
        <DetailSection title={t("panel.company")} icon={Building2}>
          <KeyValueGrid
            items={[
              { label: t("field.legalName"), value: c.legalName },
              { label: t("field.tradingName"), value: c.tradingName },
              { label: t("field.nif"), value: c.nif },
              { label: t("field.imt"), value: c.imtLicenceNumber },
              { label: t("field.contactEmail"), value: c.contactEmail },
              { label: t("field.contactPhone"), value: c.contactPhone },
            ]}
          />
        </DetailSection>
        <DetailSection title={t("panel.account")} icon={UserRound}>
          <KeyValueGrid
            items={[
              { label: t("field.name"), value: o.name },
              { label: t("field.email"), value: o.email },
              { label: t("field.phone"), value: o.phone },
              {
                label: t("field.accountStatus"),
                value: <StatusBadge kind="userAccount" value={o.accountStatus} />,
              },
            ]}
          />
        </DetailSection>
        <DetailSection title={t("licence.title")} icon={CalendarClock}>
          <LicenceExpiry operator={o} />
        </DetailSection>
        <DetailSection title={t("panel.documents")} icon={FileText}>
          {o.documents.length === 0 && !c.photoUrl ? (
            <p className="text-sm text-gray-500 italic">{t("panel.noDocuments")}</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {c.photoUrl && (
                <DocumentTile
                  label={t("panel.photo")}
                  file={{ label: t("panel.photo"), url: c.photoUrl }}
                />
              )}
              {o.documents.map((d, i) => {
                const label = docLabel(d.type);
                const meta = [
                  d.version ? t("panel.version", { version: d.version }) : null,
                  d.expiresAt ? t("panel.docExpires", { date: format.date(d.expiresAt) }) : null,
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <div key={`${d.type}-${i}`} className="flex min-w-0 flex-col gap-1.5">
                    <DocumentTile label={label} file={{ label, url: d.fileUrl }} />
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
                      {d.status && (
                        <StatusBadge kind="operatorDocument" value={operatorDocStatus(d.status)} />
                      )}
                      {meta && <span>{meta}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <p className="mt-3 text-xs text-gray-500">{t("panel.filesHint")}</p>
        </DetailSection>
      </DetailPage>
      <ReasonDialog
        open={dialog === "approve"}
        title={t("approveTitle", { name })}
        description={t("approveBody")}
        warning={c.licenceExpiresAt ? undefined : t("approveWarning")}
        confirmLabel={t("approve")}
        tone="success"
        pending={accept.isPending}
        problem={problem}
        onConfirm={() => {
          setProblem(null);
          accept.mutate({ userId: o.userId, name });
        }}
        onClose={closeDialog}
      />
      <ReasonDialog
        open={dialog === "reject"}
        title={t("rejectTitle", { name })}
        description={t("rejectBody")}
        confirmLabel={t("reject")}
        tone="destructive"
        needsReason
        pending={reject.isPending}
        problem={problem}
        onConfirm={({ reason }) => {
          setProblem(null);
          reject.mutate({ userId: o.userId, name, reason });
        }}
        onClose={closeDialog}
      />
    </>
  );
}

const OPERATOR_DOC_STATUSES = ["PENDING", "VERIFIED", "REJECTED", "EXPIRED", "SUPERSEDED"] as const;
const operatorDocStatus = (value: string) => {
  const v = value.toUpperCase();
  return (OPERATOR_DOC_STATUSES as readonly string[]).includes(v)
    ? (v as (typeof OPERATOR_DOC_STATUSES)[number])
    : "UNKNOWN";
};

/** PATCH /kyc/operators/:userId/licence-expiry, with the API's warning shown when set. */
function LicenceExpiry({ operator }: { operator: OperatorApplicant }) {
  const t = useTranslations("review.operator.licence");
  const tActions = useTranslations("review.actions");
  const format = useFormat();
  const problemOf = useReviewProblem();
  const id = useId();
  const current = operator.company.licenceExpiresAt;
  const [day, setDay] = useState(current ? current.slice(0, 10) : "");
  const [problem, setProblem] = useState<ReviewProblem | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const save = useServiceMutation({
    mutationFn: setOperatorLicenceExpiry,
    invalidate: [operatorQueueKey],
    onSuccess: (result) => {
      setWarning(result.warning);
      toast.success(t("saved"));
    },
    onError: (error) => setProblem(problemOf(error)),
  });
  const today = new Date().toISOString().slice(0, 10);
  const isPast = !!day && day < today;

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-gray-500">{t("hint")}</p>
      <p className="text-sm">
        {current ? t("current", { date: format.date(current) }) : t("none")}
      </p>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setProblem(null);
          setWarning(null);
          save.mutate({ userId: operator.userId, day });
        }}
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-day`}>{t("label")}</Label>
          <Input
            id={`${id}-day`}
            type="date"
            value={day}
            onChange={(e) => setDay(e.target.value)}
            className="w-44"
            disabled={save.isPending}
          />
        </div>
        <Button
          type="submit"
          variant="outline"
          disabled={!day || save.isPending || day === current?.slice(0, 10)}
        >
          {save.isPending ? tActions("working") : t("save")}
        </Button>
      </form>
      {isPast && <InlineAlert tone="warning">{t("past")}</InlineAlert>}
      {warning && <InlineAlert tone="warning">{warning}</InlineAlert>}
      <ReviewProblemAlert problem={problem} />
    </div>
  );
}
