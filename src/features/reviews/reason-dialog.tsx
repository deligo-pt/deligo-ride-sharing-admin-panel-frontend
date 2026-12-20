"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { InlineAlert } from "@/components/feedback/inline-alert";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NOTE_MAX, REASON_MAX, reasonProblem } from "@/lib/api/review-types";
import { cn } from "@/lib/utils";
import type { ReviewProblem } from "./review-problem";
import { ReviewProblemAlert } from "./review-problem-alert";

export type ReasonValues = { reason: string; note: string };

/**
 * The one confirm dialog for review decisions (admin_plan.md R1): approve,
 * reject (reason 5–500, shown to the applicant), complete, block… An optional
 * internal note (≤ 500) and a warning line. The parent runs the call and
 * passes `pending` / `problem`; the dialog clears itself when it closes.
 */
export function ReasonDialog({
  open,
  title,
  description,
  confirmLabel,
  tone = "default",
  needsReason = false,
  reasonHint,
  optionalReason,
  withNote = false,
  noteText,
  children,
  ready = true,
  warning,
  pending = false,
  problem = null,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description?: React.ReactNode;
  confirmLabel: string;
  /** Button colour: food uses red for Reject, orange for Block. */
  tone?: "default" | "destructive" | "warning" | "success";
  needsReason?: boolean;
  /** Replaces the "shown to the applicant" hint of a required reason. */
  reasonHint?: string;
  /**
   * A reason that may be left empty (0–500), e.g. a status change. Its own
   * hint, because who reads it differs from a rejection.
   */
  optionalReason?: {
    hint: string;
    /** When something is written, at least 5 characters. */ whole?: boolean;
  };
  withNote?: boolean;
  /** Replaces "Internal note — only admins see this", when others can read it. */
  noteText?: { label: string; hint: string };
  /** Extra fields above the reason; `ready` = they are filled in. */
  children?: React.ReactNode;
  ready?: boolean;
  warning?: React.ReactNode;
  pending?: boolean;
  problem?: ReviewProblem | null;
  onConfirm: (values: ReasonValues) => void;
  onClose: () => void;
}) {
  const t = useTranslations("review");
  const id = useId();
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [touched, setTouched] = useState(false);

  const reasonError = needsReason
    ? reasonProblem(reason)
    : optionalReason?.whole && reason.trim()
      ? reasonProblem(reason)
      : optionalReason && reason.trim().length > REASON_MAX
        ? ("tooLong" as const)
        : null;
  const showReason = needsReason || !!optionalReason;
  const noteTooLong = note.trim().length > NOTE_MAX;
  const valid = !reasonError && !noteTooLong && ready;

  const close = () => {
    if (pending) return;
    setReason("");
    setNote("");
    setTouched(false);
    onClose();
  };

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && close()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
        </AlertDialogHeader>

        {warning && <InlineAlert tone="warning">{warning}</InlineAlert>}

        {children}

        {showReason && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-reason`}>
              {t(optionalReason ? "reason.optionalLabel" : "reason.label")}
            </Label>
            <Textarea
              id={`${id}-reason`}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              onBlur={() => setTouched(true)}
              maxLength={REASON_MAX}
              rows={4}
              disabled={pending}
              aria-invalid={touched && !!reasonError}
              aria-describedby={`${id}-reason-hint`}
            />
            <div
              id={`${id}-reason-hint`}
              className="text-muted-foreground flex justify-between gap-3 text-xs"
            >
              <span className={cn(touched && reasonError && "text-destructive")}>
                {touched && reasonError
                  ? t(`reason.${reasonError}`)
                  : (optionalReason?.hint ?? reasonHint ?? t("reason.hint"))}
              </span>
              <span className="tabular-nums">
                {t("reason.count", { count: reason.trim().length })}
              </span>
            </div>
          </div>
        )}

        {withNote && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-note`}>{noteText?.label ?? t("reason.note")}</Label>
            <Textarea
              id={`${id}-note`}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={NOTE_MAX}
              rows={2}
              disabled={pending}
            />
            <p className="text-muted-foreground text-xs">
              {noteText?.hint ?? t("reason.noteHint")}
            </p>
          </div>
        )}

        <ReviewProblemAlert problem={problem} />

        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t("actions.cancel")}</AlertDialogCancel>
          <Button
            variant={tone}
            disabled={pending || !valid}
            onClick={() => {
              setTouched(true);
              if (valid) onConfirm({ reason: reason.trim(), note: note.trim() });
            }}
          >
            {pending ? t("actions.working") : confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
