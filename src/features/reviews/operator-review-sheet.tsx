"use client";

import { useId, useState } from "react";
import { Check, FileText, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { StatusBadge } from "@/components/badges/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useServiceMutation } from "@/hooks/queries/use-service-mutation";
import { useFormat } from "@/lib/use-format";
import {
  acceptOperator,
  rejectOperator,
  setOperatorLicenceExpiry,
  type OperatorApplicant,
} from "@/services/registration-review";
import { BlockControl } from "./block-control";
import { OpenFileButton } from "./file-viewer";
import { operatorQueueKey, operatorTitle } from "./operator-review-card";
import { ReasonDialog } from "./reason-dialog";
import { useReviewProblem, type ReviewProblem } from "./review-problem";
import { ReviewProblemAlert } from "./review-problem-alert";

/**
 * One operator's application (admin_plan.md R2, guide §7): company and
 * contact, documents, the IMT licence expiry, then Approve or Reject.
 * Operators are decided as a whole, not document by document.
 */
export function OperatorReviewSheet({
  operator,
  onClose,
}: {
  operator: OperatorApplicant | null;
  onClose: () => void;
}) {
  const t = useTranslations("review.operator");
  const format = useFormat();
  const problemOf = useReviewProblem();
  const [dialog, setDialog] = useState<null | "approve" | "reject">(null);
  const [problem, setProblem] = useState<ReviewProblem | null>(null);

  const closeDialog = () => {
    setDialog(null);
    setProblem(null);
  };
  const decided = (message: string) => {
    toast.success(message);
    closeDialog();
    onClose();
  };
  const onError = (error: unknown) => setProblem(problemOf(error));

  // `name` travels with the call, so the toast names the operator after the list dropped it.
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

  const docLabel = (type: string) => {
    const key = `doc.${type}` as Parameters<typeof t>[0];
    return t.has(key) ? t(key) : type;
  };
  const o = operator;
  const c = o?.company;
  const busy = accept.isPending || reject.isPending;

  return (
    <Sheet open={!!o} onOpenChange={(next) => !next && !busy && onClose()}>
      <SheetContent className="gap-0 overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        {o && c && (
          <>
            <SheetHeader className="border-b">
              <div className="flex flex-wrap items-center gap-2 pe-8">
                <SheetTitle className="text-lg">{operatorTitle(o)}</SheetTitle>
                <StatusBadge kind="operator" value={c.status} />
              </div>
              <SheetDescription>
                {c.submittedAt
                  ? t("panel.submittedAt", { date: format.dateTime(c.submittedAt) })
                  : o.email}
              </SheetDescription>
            </SheetHeader>

            <div className="flex flex-col gap-5 p-4">
              <Fields
                title={t("panel.company")}
                rows={[
                  [t("field.legalName"), c.legalName],
                  [t("field.tradingName"), c.tradingName],
                  [t("field.nif"), c.nif],
                  [t("field.imt"), c.imtLicenceNumber],
                  [t("field.contactEmail"), c.contactEmail],
                  [t("field.contactPhone"), c.contactPhone],
                ]}
              />
              <Fields
                title={t("panel.account")}
                rows={[
                  [t("field.name"), o.name],
                  [t("field.email"), o.email],
                  [t("field.phone"), o.phone],
                ]}
                extra={
                  <div>
                    <dt className="text-muted-foreground text-xs">{t("field.accountStatus")}</dt>
                    <dd className="mt-0.5">
                      <StatusBadge kind="userAccount" value={o.accountStatus} />
                    </dd>
                  </div>
                }
              />

              <Separator />
              <LicenceExpiry operator={o} />
              <Separator />

              <section className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold">{t("panel.documents")}</h3>
                {c.photoUrl && (
                  <DocumentRow label={t("panel.photo")} url={c.photoUrl} meta={null} />
                )}
                {o.documents.length === 0 && !c.photoUrl ? (
                  <p className="text-muted-foreground text-sm">{t("panel.noDocuments")}</p>
                ) : (
                  o.documents.map((d, i) => (
                    <DocumentRow
                      key={`${d.type}-${i}`}
                      label={docLabel(d.type)}
                      url={d.fileUrl}
                      meta={[
                        d.version ? t("panel.version", { version: d.version }) : null,
                        d.expiresAt
                          ? t("panel.docExpires", { date: format.date(d.expiresAt) })
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      status={d.status}
                    />
                  ))
                )}
                <p className="text-muted-foreground text-xs">{t("panel.filesHint")}</p>
              </section>

              <InlineAlert tone="info">{t("panel.apiGap")}</InlineAlert>
            </div>

            <SheetFooter className="bg-background sticky bottom-0 flex-row flex-wrap justify-end gap-2 border-t">
              {/* Block / Unblock (admin_plan.md R7) sits apart from the decision. */}
              <div className="me-auto">
                <BlockControl
                  userId={o.userId}
                  name={operatorTitle(o)}
                  accountStatus={o.accountStatus}
                  module="fleet"
                  invalidate={[operatorQueueKey]}
                  onDone={onClose}
                />
              </div>
              <Button variant="outline" onClick={() => setDialog("reject")} disabled={busy}>
                <X aria-hidden />
                {t("reject")}
              </Button>
              <Button onClick={() => setDialog("approve")} disabled={busy}>
                <Check aria-hidden />
                {t("approve")}
              </Button>
            </SheetFooter>

            <ReasonDialog
              open={dialog === "approve"}
              title={t("approveTitle", { name: operatorTitle(o) })}
              description={t("approveBody")}
              warning={c.licenceExpiresAt ? undefined : t("approveWarning")}
              confirmLabel={t("approve")}
              pending={accept.isPending}
              problem={problem}
              onConfirm={() => {
                setProblem(null);
                accept.mutate({ userId: o.userId, name: operatorTitle(o) });
              }}
              onClose={closeDialog}
            />
            <ReasonDialog
              open={dialog === "reject"}
              title={t("rejectTitle", { name: operatorTitle(o) })}
              description={t("rejectBody")}
              confirmLabel={t("reject")}
              tone="destructive"
              needsReason
              pending={reject.isPending}
              problem={problem}
              onConfirm={({ reason }) => {
                setProblem(null);
                reject.mutate({ userId: o.userId, name: operatorTitle(o), reason });
              }}
              onClose={closeDialog}
            />
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Fields({
  title,
  rows,
  extra,
}: {
  title: string;
  rows: [string, string][];
  extra?: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      <dl className="grid gap-x-6 gap-y-2.5 text-sm sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-muted-foreground text-xs">{label}</dt>
            <dd className="mt-0.5 break-words">{value || "—"}</dd>
          </div>
        ))}
        {extra}
      </dl>
    </section>
  );
}

const OPERATOR_DOC_STATUSES = ["PENDING", "VERIFIED", "REJECTED", "EXPIRED", "SUPERSEDED"] as const;
const operatorDocStatus = (value: string) => {
  const v = value.toUpperCase();
  return (OPERATOR_DOC_STATUSES as readonly string[]).includes(v)
    ? (v as (typeof OPERATOR_DOC_STATUSES)[number])
    : "UNKNOWN";
};

function DocumentRow({
  label,
  url,
  meta,
  status,
}: {
  label: string;
  url: string;
  meta: string | null;
  status?: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border p-2.5">
      <FileText aria-hidden className="text-muted-foreground size-4 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{label}</div>
        {(meta || status) && (
          <div className="text-muted-foreground flex flex-wrap items-center gap-1.5 text-xs">
            {status && <StatusBadge kind="operatorDocument" value={operatorDocStatus(status)} />}
            {meta && <span className="truncate">{meta}</span>}
          </div>
        )}
      </div>
      {url && <OpenFileButton file={{ label, url }} />}
    </div>
  );
}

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
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{t("title")}</h3>
      <p className="text-muted-foreground text-xs">{t("hint")}</p>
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
    </section>
  );
}
