"use client";

import { useId, useState } from "react";
import { Pencil, ShieldCheck, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { KeyValueGrid } from "@/components/detail/detail-parts";
import { DetailSection } from "@/components/detail/food-detail";
import { InlineAlert } from "@/components/feedback/inline-alert";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ReasonDialog } from "@/features/reviews/reason-dialog";
import { useReviewProblem, type ReviewProblem } from "@/features/reviews/review-problem";
import { ReviewProblemAlert } from "@/features/reviews/review-problem-alert";
import { useServiceMutation } from "@/hooks/queries/use-service-mutation";
import { NOTE_MAX } from "@/lib/api/review-types";
import { toYmd } from "@/lib/date-range";
import { useFormat } from "@/lib/use-format";
import {
  complianceChanges,
  complianceDay,
  complianceProblem,
  CRIMINAL_RECORD_STATUSES,
  humanizeCode,
  recordCompliance,
  type ComplianceInput,
  type EligibilityDetail,
} from "@/services/eligibility";
import { eligibilityKey } from "./queries";

type Compliance = EligibilityDetail["compliance"];

const RECORD_TONE: Record<string, "success" | "info" | "danger" | "neutral"> = {
  VALID: "success",
  PENDING: "info",
  EXPIRED: "danger",
  REJECTED: "danger",
};

function CriminalRecordBadge({ value }: { value: string }) {
  const t = useTranslations("eligibility.detail.compliance.status");
  const known = CRIMINAL_RECORD_STATUSES.find((s) => s === value);
  return (
    <Badge variant={RECORD_TONE[value] ?? "neutral"}>
      {known ? t(known) : humanizeCode(value)}
    </Badge>
  );
}

/**
 * Criminal record and IMT registration (module 4 plan MA5): an admin checks
 * the papers and records the result here; the driver never uploads them.
 * Changing them needs `drivers:approve`.
 */
export function ComplianceSection({
  id,
  name,
  compliance: c,
}: {
  id: string;
  name: string;
  compliance: Compliance;
}) {
  const t = useTranslations("eligibility.detail.compliance");
  const tDetail = useTranslations("eligibility.detail");
  const tRecheck = useTranslations("eligibility.detail.recheck");
  const format = useFormat();
  const allowed = usePermission()("drivers", "approve");
  const problemOf = useReviewProblem();
  const [open, setOpen] = useState<"edit" | "withdraw" | null>(null);
  const [problem, setProblem] = useState<ReviewProblem | null>(null);
  const close = () => {
    setOpen(null);
    setProblem(null);
  };
  const mutation = useServiceMutation({
    mutationFn: (input: ComplianceInput) => recordCompliance(id, input),
    invalidate: [eligibilityKey],
    onSuccess: (result, input) => {
      toast.success(t(input.imtRegistrationExpiresAt === null ? "withdrawn" : "saved"), {
        description: tRecheck(result.eligible ? "doneYes" : "doneNo", { name }),
      });
      close();
    },
    onError: (error) => setProblem(problemOf(error)),
  });
  const save = (input: ComplianceInput) => {
    setProblem(null);
    mutation.mutate(input);
  };
  const date = (iso: string | null) => (iso ? format.date(iso) : tDetail("notRecorded"));

  return (
    <DetailSection title={t("title")} icon={ShieldCheck}>
      <div className="flex flex-col gap-4">
        <KeyValueGrid
          columns={2}
          items={[
            {
              label: t("criminalRecord"),
              value: c.criminalRecordStatus ? (
                <CriminalRecordBadge value={c.criminalRecordStatus} />
              ) : (
                tDetail("notRecorded")
              ),
            },
            {
              label: t("criminalRecordChecked"),
              value: c.criminalRecordCheckedAt
                ? format.dateTime(c.criminalRecordCheckedAt)
                : tDetail("notRecorded"),
            },
            { label: t("criminalRecordUntil"), value: date(c.criminalRecordValidUntil) },
            { label: t("imt"), value: date(c.imtRegistrationExpiresAt) },
          ]}
        />
        {allowed && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setOpen("edit")}>
              <Pencil aria-hidden />
              {t("edit")}
            </Button>
            {c.imtRegistrationExpiresAt && (
              <Button size="sm" variant="outline" onClick={() => setOpen("withdraw")}>
                <Undo2 aria-hidden />
                {t("withdraw")}
              </Button>
            )}
          </div>
        )}
      </div>
      {open === "edit" && (
        <ComplianceDialog
          name={name}
          compliance={c}
          pending={mutation.isPending}
          problem={problem}
          onSave={save}
          onClose={close}
        />
      )}
      {open === "withdraw" && (
        <ReasonDialog
          open
          title={t("withdrawTitle", { name })}
          description={t("withdrawBody", { date: date(c.imtRegistrationExpiresAt) })}
          confirmLabel={t("withdraw")}
          tone="destructive"
          withNote
          noteText={{ label: tRecheck("note"), hint: tRecheck("noteHint") }}
          pending={mutation.isPending}
          problem={problem}
          onConfirm={({ note }) => save({ imtRegistrationExpiresAt: null, ...(note && { note }) })}
          onClose={close}
        />
      )}
    </DetailSection>
  );
}

function ComplianceDialog({
  name,
  compliance: c,
  pending,
  problem,
  onSave,
  onClose,
}: {
  name: string;
  compliance: Compliance;
  pending: boolean;
  problem: ReviewProblem | null;
  onSave: (input: ComplianceInput) => void;
  onClose: () => void;
}) {
  const t = useTranslations("eligibility.detail.compliance");
  const tRecheck = useTranslations("eligibility.detail.recheck");
  const tAct = useTranslations("review.actions");
  const id = useId();
  const [status, setStatus] = useState(c.criminalRecordStatus);
  const [until, setUntil] = useState(complianceDay(c.criminalRecordValidUntil));
  const [imt, setImt] = useState(complianceDay(c.imtRegistrationExpiresAt));
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const [today] = useState(() => toYmd(new Date()));

  const input = complianceChanges(c, { status, until, imt, note });
  const wrong = complianceProblem(input);
  const untilWrong = wrong === "untilMissing" || wrong === "untilPast" ? wrong : null;
  // A date the admin can see is wrong shows at once; a missing one only after Save.
  const showUntil = untilWrong && (tried || untilWrong === "untilPast");
  const imtPast = !!input.imtRegistrationExpiresAt && input.imtRegistrationExpiresAt < today;

  return (
    <AlertDialog open onOpenChange={(next) => !next && !pending && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("editTitle", { name })}</AlertDialogTitle>
          <AlertDialogDescription>{t("editBody")}</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-status`}>{t("criminalRecord")}</Label>
            <Select value={status} onValueChange={setStatus} disabled={pending}>
              <SelectTrigger id={`${id}-status`} className="w-full">
                <SelectValue placeholder={t("choose")} />
              </SelectTrigger>
              <SelectContent>
                {CRIMINAL_RECORD_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {t(`status.${s}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {status === "VALID" && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${id}-until`}>{t("until")}</Label>
              <Input
                id={`${id}-until`}
                type="date"
                min={today}
                value={until}
                onChange={(e) => setUntil(e.target.value)}
                disabled={pending}
                aria-invalid={!!showUntil}
                aria-describedby={showUntil ? `${id}-until-error` : undefined}
              />
              {showUntil && (
                <p id={`${id}-until-error`} className="text-xs text-destructive">
                  {t(`problem.${untilWrong}`)}
                </p>
              )}
            </div>
          )}
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor={`${id}-imt`}>{t("imt")}</Label>
            <Input
              id={`${id}-imt`}
              type="date"
              value={imt}
              onChange={(e) => setImt(e.target.value)}
              disabled={pending}
              aria-describedby={`${id}-imt-hint`}
            />
            <p id={`${id}-imt-hint`} className="text-xs text-muted-foreground">
              {t(c.imtRegistrationExpiresAt ? "imtHintKeep" : "imtHint")}
            </p>
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor={`${id}-note`}>{tRecheck("note")}</Label>
            <Textarea
              id={`${id}-note`}
              rows={2}
              maxLength={NOTE_MAX}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={pending}
            />
            <p className="text-xs text-muted-foreground">{tRecheck("noteHint")}</p>
          </div>
        </div>
        {imtPast && <InlineAlert tone="warning">{t("imtPast")}</InlineAlert>}
        <ReviewProblemAlert problem={problem} />
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{tAct("cancel")}</AlertDialogCancel>
          <Button
            disabled={pending || wrong === "nothing"}
            onClick={() => {
              setTried(true);
              if (!wrong) onSave(input);
            }}
          >
            {pending ? tAct("working") : t("save")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
