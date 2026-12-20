"use client";

import { useId, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ShieldCheck, ShieldX, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { usePermission } from "@/components/session/permissions";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useServiceMutation } from "@/hooks/queries/use-service-mutation";
import { NOTE_MAX } from "@/lib/api/review-types";
import { useFormat } from "@/lib/use-format";
import {
  completeRegistration,
  isAwaitingReview,
  isQualification,
  reconcileDocument,
  reviewDocument,
  reviewDriverKyc,
  type DocumentRecord,
  type Outcome,
  type ReconcileInput,
  type RegistrationDetail,
} from "@/services/registration-review";
import { pendingDocumentsKey } from "./pending-documents-card";
import { registrationQueueKey } from "./registration-queue-card";
import { ReasonDialog } from "./reason-dialog";
import { useReviewProblem, type ReviewProblem } from "./review-problem";
import { ReviewProblemAlert } from "./review-problem-alert";

/** Everything a decision changes: the page, its document versions and the queue. */
type Target = { driverProfileId: string; registrationId?: string };
const keysOf = (d: Target) => [
  ...(d.registrationId ? [["review", "registration", d.registrationId]] : []),
  ["review", "driver-documents", d.driverProfileId],
  [...registrationQueueKey],
  [...pendingDocumentsKey],
];

const targetOf = (d: RegistrationDetail): Target => ({
  driverProfileId: d.driverProfileId,
  registrationId: d.registration.id,
});

/** Shared dialog state: which one is open and what the API said last. */
function useDecision<T extends string>(d: Target) {
  const problemOf = useReviewProblem();
  const queryClient = useQueryClient();
  const keys = keysOf(d);
  const [open, setOpen] = useState<T | null>(null);
  const [problem, setProblem] = useState<ReviewProblem | null>(null);
  const close = () => {
    setOpen(null);
    setProblem(null);
  };
  return {
    open,
    setOpen,
    problem,
    close,
    keys,
    onError: (error: unknown) => {
      const next = problemOf(error);
      setProblem(next);
      // 409: the record changed under us — refresh the page behind the dialog.
      if (next.reload)
        for (const queryKey of keys) void queryClient.invalidateQueries({ queryKey });
    },
  };
}

export const useCanDecide = () => usePermission()("drivers", "approve");

const driverName = (d: RegistrationDetail) => d.personalInfo.name || d.personalInfo.email;

// ── 1. Documents ──────────────────────────────────────────────────────────

/**
 * Approve / Reject for the newest version waiting for review, Reconcile for
 * a flagged one (admin_plan.md R5, guide §4.4–4.5). Returns the per-version
 * buttons for `RegistrationDocuments` plus the dialogs to render once. The
 * certificates (GROUP_2, CMTVDE) use it too, with their own wording.
 */
export function useDocumentDecisions(d: Target) {
  const t = useTranslations("review.decide.doc");
  const tDoc = useTranslations("review.docType");
  const can = useCanDecide();
  const s = useDecision<"approve" | "reject" | "reconcile">(d);
  const [record, setRecord] = useState<DocumentRecord | null>(null);
  const format = useFormat();
  const day = (v?: string | null) => (v ? format.date(v) : "—");
  const certificate = !!record && isQualification(record.type);
  const name = (r: DocumentRecord | null) => (r && r.type !== "UNKNOWN" ? tDoc(r.type) : "");

  const done = (
    outcome: Outcome,
    key: "approved" | "rejected" | "reconciled",
    r: DocumentRecord,
  ) => {
    toast.success(t(outcome === "UNCHANGED" ? "unchanged" : key, { name: name(r) }));
    s.close();
  };
  const review = useServiceMutation({
    mutationFn: (v: {
      record: DocumentRecord;
      decision: "APPROVED" | "REJECTED";
      reason?: string;
    }) => reviewDocument({ recordId: v.record.id, decision: v.decision, reason: v.reason }),
    invalidate: s.keys,
    onSuccess: (res, v) =>
      done(res.outcome, v.decision === "APPROVED" ? "approved" : "rejected", v.record),
    onError: s.onError,
  });
  const reconcile = useServiceMutation({
    mutationFn: (v: { record: DocumentRecord; input: ReconcileInput }) =>
      reconcileDocument({ recordId: v.record.id, input: v.input }),
    invalidate: s.keys,
    onSuccess: (res, v) => done(res.outcome, "reconciled", v.record),
    onError: s.onError,
  });

  const start = (kind: "approve" | "reject" | "reconcile", r: DocumentRecord) => {
    setRecord(r);
    s.setOpen(kind);
  };

  const actions = (r: DocumentRecord, latest: boolean) => {
    if (!can) return null;
    if (r.reconciliationRequired)
      return (
        <Button size="sm" variant="outline" onClick={() => start("reconcile", r)}>
          {t("reconcile")}
        </Button>
      );
    // A new upload only becomes current once approved, so the newest version decides.
    if (!latest || !isAwaitingReview(r)) return null;
    return (
      <>
        <Button size="sm" variant="success" onClick={() => start("approve", r)}>
          <Check aria-hidden />
          {t("approve")}
        </Button>
        <Button size="sm" variant="destructive" onClick={() => start("reject", r)}>
          <X aria-hidden />
          {t("reject")}
        </Button>
      </>
    );
  };
  const dialogs = (
    <>
      <ReasonDialog
        open={s.open === "approve"}
        title={t("approveTitle", { name: name(record) })}
        description={
          certificate
            ? t("approveCertificateBody", {
                issued: day(record.issuedAt),
                expires: day(record.expiresAt),
              })
            : t("approveBody", { name: name(record), version: record?.version ?? 0 })
        }
        confirmLabel={t("approve")}
        tone="success"
        pending={review.isPending}
        problem={s.problem}
        onConfirm={() => record && review.mutate({ record, decision: "APPROVED" })}
        onClose={s.close}
      />
      <ReasonDialog
        open={s.open === "reject"}
        title={t("rejectTitle", { name: name(record) })}
        description={t(certificate ? "rejectCertificateBody" : "rejectBody")}
        confirmLabel={t("reject")}
        tone="destructive"
        needsReason
        pending={review.isPending}
        problem={s.problem}
        onConfirm={({ reason }) =>
          record && review.mutate({ record, decision: "REJECTED", reason })
        }
        onClose={s.close}
      />
      {record && s.open === "reconcile" && (
        <ReconcileDialog
          key={record.id}
          record={record}
          name={name(record)}
          pending={reconcile.isPending}
          problem={s.problem}
          onConfirm={(input) => reconcile.mutate({ record, input })}
          onClose={s.close}
        />
      )}
    </>
  );

  return { actions, dialogs };
}

function ReconcileDialog({
  record: r,
  name,
  pending,
  problem,
  onConfirm,
  onClose,
}: {
  record: DocumentRecord;
  name: string;
  pending: boolean;
  problem: ReviewProblem | null;
  onConfirm: (input: ReconcileInput) => void;
  onClose: () => void;
}) {
  const t = useTranslations("review.decide.doc");
  const tAct = useTranslations("review.actions");
  const id = useId();
  const day = (v: string | null) => (v ? v.slice(0, 10) : "");
  const [number, setNumber] = useState(r.documentNumber ?? "");
  const [issued, setIssued] = useState(day(r.issuedAt));
  const [expires, setExpires] = useState(day(r.expiresAt));
  const [note, setNote] = useState("");

  const submit = () => {
    // Send only what changed; `{}` just clears the flag.
    const input: ReconcileInput = {};
    if (note.trim()) input.reconciliationNote = note.trim();
    if (number.trim() && number.trim() !== (r.documentNumber ?? ""))
      input.documentNumber = number.trim();
    if (issued && issued !== day(r.issuedAt)) input.issuedAt = issued;
    if (expires && expires !== day(r.expiresAt)) input.expiresAt = expires;
    onConfirm(input);
  };

  return (
    <AlertDialog open onOpenChange={(next) => !next && !pending && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("reconcileTitle", { name })}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("reconcileBody")}
            {r.reconciliationReason && (
              <>
                <br />
                <span className="text-foreground">{r.reconciliationReason}</span>
              </>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5 sm:col-span-3">
            <Label htmlFor={`${id}-n`}>{t("number")}</Label>
            <Input id={`${id}-n`} value={number} onChange={(e) => setNumber(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-1">
            <Label htmlFor={`${id}-i`}>{t("issued")}</Label>
            <Input
              id={`${id}-i`}
              type="date"
              value={issued}
              onChange={(e) => setIssued(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor={`${id}-e`}>{t("expires")}</Label>
            <Input
              id={`${id}-e`}
              type="date"
              value={expires}
              onChange={(e) => setExpires(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-3">
            <Label htmlFor={`${id}-note`}>{t("note")}</Label>
            <Textarea
              id={`${id}-note`}
              rows={2}
              maxLength={NOTE_MAX}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>
        <ReviewProblemAlert problem={problem} />
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{tAct("cancel")}</AlertDialogCancel>
          <Button onClick={submit} disabled={pending}>
            {pending ? tAct("working") : t("save")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// ── 2. Complete ───────────────────────────────────────────────────────────

/** Disabled buttons get no hover: the reason sits on a wrapper. */
function WithReason({ reason, children }: { reason: string | null; children: React.ReactNode }) {
  return reason ? (
    <span title={reason} className="inline-flex">
      {children}
    </span>
  ) : (
    children
  );
}

/**
 * Step 2 (guide §3.3) for food's action row: only for a submitted
 * registration once nothing is missing; otherwise disabled with the reason.
 * Hidden once completed or without the permission.
 */
export function useCompleteAction(d: RegistrationDetail) {
  const t = useTranslations("review.decide.complete");
  const can = useCanDecide();
  const s = useDecision<"complete">(targetOf(d));
  const complete = useServiceMutation({
    mutationFn: () => completeRegistration(d.registration.id),
    invalidate: s.keys,
    onSuccess: (res) => {
      toast.success(t(res.outcome === "UNCHANGED" ? "unchanged" : "done"));
      s.close();
    },
    onError: s.onError,
  });
  if (!can || d.registration.status === "COMPLETED") return { button: null, dialog: null };
  const submitted = d.registration.status === "SUBMITTED";
  const ready = submitted && d.completion.ready;
  const reason = ready ? null : submitted ? t("notReady") : t("notSubmitted");

  return {
    button: (
      <WithReason reason={reason}>
        <Button disabled={!ready} onClick={() => s.setOpen("complete")}>
          <Check aria-hidden />
          {t("button")}
        </Button>
      </WithReason>
    ),
    dialog: (
      <ReasonDialog
        open={s.open === "complete"}
        title={t("confirmTitle")}
        description={t("confirmBody", { name: driverName(d) })}
        confirmLabel={t("button")}
        pending={complete.isPending}
        problem={s.problem}
        onConfirm={() => complete.mutate(undefined)}
        onClose={s.close}
      />
    ),
  };
}

// ── 3. KYC ────────────────────────────────────────────────────────────────

/**
 * Step 3 (guide §5.1) for food's action row: Approve (green) / Reject (red).
 * Disabled with the reason until the registration is completed; hidden once
 * approved (block instead). Approve is hidden once rejected (driver resubmits).
 */
export function useKycActions(d: RegistrationDetail) {
  const t = useTranslations("review.decide.kyc");
  const can = useCanDecide();
  const s = useDecision<"approve" | "reject">(targetOf(d));
  const name = driverName(d);
  const decide = useServiceMutation({
    mutationFn: (v: { decision: "APPROVED" | "REJECTED"; reason?: string; note?: string }) =>
      reviewDriverKyc({ driverProfileId: d.driverProfileId, ...v }),
    invalidate: s.keys,
    onSuccess: (_r, v) => {
      toast.success(t(v.decision === "APPROVED" ? "approved" : "rejected", { name }));
      s.close();
    },
    onError: s.onError,
  });
  if (!can || d.kycStatus === "APPROVED") return { buttons: null, dialogs: null };
  const completed = d.registration.status === "COMPLETED";
  const rejected = d.kycStatus === "REJECTED";
  const reason = completed ? null : t("waiting");

  return {
    buttons: (
      <>
        {!rejected && (
          <WithReason reason={reason}>
            <Button variant="success" disabled={!completed} onClick={() => s.setOpen("approve")}>
              <ShieldCheck aria-hidden />
              {t("approve")}
            </Button>
          </WithReason>
        )}
        <WithReason reason={reason}>
          <Button variant="destructive" disabled={!completed} onClick={() => s.setOpen("reject")}>
            <ShieldX aria-hidden />
            {t("reject")}
          </Button>
        </WithReason>
      </>
    ),
    dialogs: (
      <>
        <ReasonDialog
          open={s.open === "approve"}
          title={t("approveTitle", { name })}
          description={t("approveBody")}
          confirmLabel={t("approve")}
          tone="success"
          withNote
          pending={decide.isPending}
          problem={s.problem}
          onConfirm={({ note }) => decide.mutate({ decision: "APPROVED", note: note || undefined })}
          onClose={s.close}
        />
        <ReasonDialog
          open={s.open === "reject"}
          title={t("rejectTitle", { name })}
          description={t("rejectBody")}
          confirmLabel={t("reject")}
          tone="destructive"
          needsReason
          withNote
          pending={decide.isPending}
          problem={s.problem}
          onConfirm={({ reason, note }) =>
            decide.mutate({ decision: "REJECTED", reason, note: note || undefined })
          }
          onClose={s.close}
        />
      </>
    ),
  };
}
