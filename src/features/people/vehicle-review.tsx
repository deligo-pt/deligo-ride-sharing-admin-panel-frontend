"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CircleCheck, CircleX, ClipboardCheck, FilePlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { usePermission } from "@/components/session/permissions";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { Button } from "@/components/ui/button";
import { eligibilityKey } from "@/features/eligibility/queries";
import { ReasonDialog } from "@/features/reviews/reason-dialog";
import { useReviewProblem, type ReviewProblem } from "@/features/reviews/review-problem";
import { useServiceMutation } from "@/hooks/queries/use-service-mutation";
import {
  approvalGaps,
  documentCategoryOf,
  documentDecisions,
  inReview,
  notStarted,
  vehicleRefusal,
  type DocumentDecision,
  type VehicleDecision,
} from "@/lib/api/vehicle-review";
import type { VehicleDetail, VehicleDocument } from "@/lib/api/vehicle-types";
import { reviewVehicle, reviewVehicleDocument, startVehicleReview } from "@/services/people";
import { vehiclesKey } from "./queries";
import { useVehicleDocumentName } from "./vehicle-documents";

const FIELDS = [
  "registrationNumber",
  "registrationAuthority",
  "registrationDate",
  "registrationExpiryDate",
  "insuranceProvider",
  "insurancePolicyNumber",
  "insuranceStartDate",
  "insuranceExpiryDate",
  "inspectionType",
  "inspectionDate",
  "inspectionExpiryDate",
  "tvdeRegistrationExpiryDate",
] as const;

/** A failed decision in the panel's language. `reload` = the vehicle has changed. */
function useVehicleProblem() {
  const t = useTranslations("people.vehicle.review.problem");
  const tField = useTranslations("people.vehicle.field");
  const nameOf = useVehicleDocumentName();
  const other = useReviewProblem();
  return (error: unknown): ReviewProblem => {
    const refusal = vehicleRefusal(error);
    if (!refusal) return other(error);
    const text = (message: string) => {
      const field = FIELDS.find((f) => f === message);
      if (field) return tField(field);
      const category = documentCategoryOf(message);
      return category ? nameOf({ category }) : message;
    };
    return {
      message: t(refusal.kind),
      issues: refusal.list.map((s) => ({ path: s.path, message: text(s.message) })),
      reload: refusal.kind === "changed",
      legacyFile: false,
    };
  };
}

const useMayReview = (v: VehicleDetail) => {
  const allowed = usePermission();
  return inReview(v) && allowed("vehicles", "approve");
};

/** Runs a decision; when the vehicle changed meanwhile, shows what it is now. */
export function useDecision<T>(run: (values: T) => Promise<unknown>, done: (values: T) => string) {
  const problemOf = useVehicleProblem();
  const queryClient = useQueryClient();
  const [problem, setProblem] = useState<ReviewProblem | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const close = () => {
    setOpen(null);
    setProblem(null);
  };
  const mutation = useServiceMutation({
    mutationFn: run,
    // A driver can't take rides with a vehicle that isn't approved.
    invalidate: [vehiclesKey, eligibilityKey],
    onSuccess: (_, values) => {
      toast.success(done(values));
      close();
    },
    onError: (error) => {
      const p = problemOf(error);
      if (p.reload) {
        void queryClient.invalidateQueries({ queryKey: vehiclesKey });
        toast.error(p.message);
        return close();
      }
      setProblem(p);
    },
  });
  return { open, setOpen, close, problem, setProblem, mutation };
}

/** Where the review stands: what is left, or that it can be approved. */
export function ReviewProgress({ v, now }: { v: VehicleDetail; now: number }) {
  const t = useTranslations("people.vehicle.review");
  const tEnd = useTranslations("people.vehicles.end");
  const nameOf = useVehicleDocumentName();
  const mayReview = useMayReview(v);
  const queue = notStarted(v);
  const { mutation, problem, setProblem } = useDecision(startVehicleReview, () => t("started"));
  if (!inReview(v)) return null;
  const { documents, dates } = approvalGaps(v, now);
  const ready = !documents.length && !dates.length;
  return (
    <InlineAlert tone={ready ? "success" : "info"}>
      <div className="flex flex-col items-start gap-2">
        <span className="font-medium">{t(ready ? "ready" : "waiting")}</span>
        {!ready && (
          <ul className="flex list-disc flex-col gap-1 pl-4">
            {documents.length > 0 && (
              <li>
                {t("leftDocuments")}: {documents.map((category) => nameOf({ category })).join(", ")}
                .
              </li>
            )}
            {dates.length > 0 && (
              <li>
                {t("leftDates")}: {dates.map((d) => tEnd(d)).join(", ")}.
              </li>
            )}
          </ul>
        )}
        {mayReview && queue.length > 0 && (
          <Button
            size="sm"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => {
              setProblem(null);
              mutation.mutate({ id: v.id, documentIds: queue.map((d) => d.id) });
            }}
          >
            <ClipboardCheck aria-hidden />
            {t(mutation.isPending ? "starting" : "start")}
          </Button>
        )}
        {problem && <span className="text-destructive">{problem.message}</span>}
      </div>
    </InlineAlert>
  );
}

const DECISION = {
  VERIFIED: { icon: CircleCheck, tone: "success" },
  RESUBMISSION_REQUIRED: { icon: FilePlus, tone: "warning" },
  REJECTED: { icon: CircleX, tone: "destructive" },
} as const;
type Shown = keyof typeof DECISION;

/** Verify, ask for a new one, reject: only a current document of a vehicle in review. */
export function DocumentReview({
  v,
  d,
  now,
}: {
  v: VehicleDetail;
  d: VehicleDocument;
  now: number;
}) {
  const t = useTranslations("people.vehicle.review.document");
  const tReview = useTranslations("people.vehicle.review");
  const name = useVehicleDocumentName()(d);
  const mayReview = useMayReview(v);
  const { open, setOpen, close, problem, setProblem, mutation } = useDecision(
    (values: { decision: DocumentDecision; reason?: string }) =>
      reviewVehicleDocument({ id: v.id, documentId: d.id, ...values }),
    ({ decision }) => (decision in DECISION ? t(`${decision as Shown}.done`, { name }) : ""),
  );
  if (!mayReview || !d.current) return null;
  const asking = (Object.keys(DECISION) as Shown[]).find((k) => k === open);
  return (
    <div className="flex flex-wrap gap-2">
      {documentDecisions(d, now).map((decision) => {
        const Icon = DECISION[decision].icon;
        return (
          <Button
            key={decision}
            size="sm"
            variant="outline"
            aria-label={`${t(`${decision}.button`)}: ${name}`}
            onClick={() => setOpen(decision)}
          >
            <Icon aria-hidden />
            {t(`${decision}.button`)}
          </Button>
        );
      })}
      {asking && (
        <ReasonDialog
          open
          title={t(`${asking}.title`, { name })}
          description={t(`${asking}.body`)}
          confirmLabel={t(`${asking}.button`)}
          tone={DECISION[asking].tone}
          needsReason={asking !== "VERIFIED"}
          reasonHint={tReview("reasonHint")}
          pending={mutation.isPending}
          problem={problem}
          onConfirm={({ reason }) => {
            setProblem(null);
            mutation.mutate(
              asking === "VERIFIED" ? { decision: asking } : { decision: asking, reason },
            );
          }}
          onClose={close}
        />
      )}
    </div>
  );
}

/** Approve or reject the vehicle itself. */
export function VehicleReviewActions({ v, now }: { v: VehicleDetail; now: number }) {
  const t = useTranslations("people.vehicle.review.vehicle");
  const tReview = useTranslations("people.vehicle.review");
  const { documents, dates } = approvalGaps(v, now);
  const ready = !documents.length && !dates.length;
  const name = [[v.brand, v.model].filter(Boolean).join(" "), v.plate && `(${v.plate})`]
    .filter(Boolean)
    .join(" ");
  const { open, setOpen, close, problem, setProblem, mutation } = useDecision(
    (values: { decision: VehicleDecision; reason?: string }) =>
      reviewVehicle({ id: v.id, ...values }),
    ({ decision }) => t(`${decision}.done`),
  );
  const asking = open === "APPROVED" || open === "REJECTED" ? open : null;
  return (
    <>
      <Button variant="destructive" onClick={() => setOpen("REJECTED")}>
        <CircleX aria-hidden />
        {t("REJECTED.button")}
      </Button>
      <Button
        variant="success"
        disabled={!ready}
        title={ready ? undefined : t("notYet")}
        onClick={() => setOpen("APPROVED")}
      >
        <CircleCheck aria-hidden />
        {t("APPROVED.button")}
      </Button>
      {asking && (
        <ReasonDialog
          open
          title={t(`${asking}.title`, { name })}
          description={t(`${asking}.body`)}
          confirmLabel={t(`${asking}.button`)}
          tone={asking === "APPROVED" ? "success" : "destructive"}
          needsReason={asking === "REJECTED"}
          reasonHint={tReview("reasonHint")}
          pending={mutation.isPending}
          problem={problem}
          onConfirm={({ reason }) => {
            setProblem(null);
            mutation.mutate(
              asking === "APPROVED" ? { decision: asking } : { decision: asking, reason },
            );
          }}
          onClose={close}
        />
      )}
    </>
  );
}
