"use client";

import { useId, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Ban, ShieldOff, SlidersHorizontal, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { KeyValueGrid } from "@/components/detail/detail-parts";
import { DetailSection } from "@/components/detail/food-detail";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { useSession } from "@/components/session/session-provider";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useReviewProblem } from "@/features/reviews/review-problem";
import { useServiceMutation } from "@/hooks/queries/use-service-mutation";
import { isServiceError } from "@/lib/service-error";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import {
  createOverride,
  exemptionOptions,
  humanizeCode,
  OVERRIDE_NOTE_MAX,
  OVERRIDE_REASON_MAX,
  overrideNoteProblem,
  overrideReasonProblem,
  overrideWhenProblem,
  revokeOverride,
  type EligibilityDetail,
  type EligibilityOverride,
  type ExemptionCode,
  type OverrideInput,
} from "@/services/eligibility";
import { useReasonLabel } from "./eligibility-parts";
import { eligibilityKey } from "./queries";

type Change = OverrideInput | { kind: "REVOKE"; override: EligibilityOverride; reason: string };
type Open = { kind: "BLOCK" | "EXEMPTION" } | { kind: "REVOKE"; override: EligibilityOverride };

/** `status` is the server's `effectiveStatus`: an ACTIVE row past its end already reads EXPIRED. */
const isActive = (o: EligibilityOverride) => o.status === "ACTIVE";
/** In force later: added with a start date still ahead. */
const isLater = (o: EligibilityOverride) =>
  isActive(o) && !!o.startsAt && Date.parse(o.startsAt) > Date.now();

const apiCode = (error: unknown) =>
  isServiceError(error) ? String(error.details?.apiCode ?? "") : "";

/** "2026-12-21T14:30" for a datetime field, in the browser's time. */
const localInput = (ms: number) => {
  const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16);
};

/**
 * Admin decisions on top of the rules (module 4 plan MA6, module 8 plan EA3):
 * "Block from rides" (not the account Block: that one is on the driver page),
 * "Allow an exception" for the few reasons the API lets an admin ignore, and
 * Revoke. Only a SUPER ADMIN may add or revoke (the API answers 403 to an ADMIN).
 */
export function OverridesSection({
  id,
  name,
  data,
}: {
  id: string;
  name: string;
  data: EligibilityDetail;
}) {
  const t = useTranslations("eligibility.detail.overrides");
  const tRecheck = useTranslations("eligibility.detail.recheck");
  const { session } = useSession();
  const client = useQueryClient();
  const problemOf = useReviewProblem();
  const [open, setOpen] = useState<Open | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const allowed = session.role === "SUPER_ADMIN";
  const has = (kind: string) => data.overrides.some((o) => isActive(o) && o.kind === kind);
  const options = exemptionOptions(data);
  const canBlock = allowed && !has("BLOCK");
  const canExempt = allowed && !has("EXEMPTION") && options.length > 0;

  const close = () => {
    setOpen(null);
    setProblem(null);
  };
  const start = (next: Open) => {
    setProblem(null);
    setOpen(next);
  };
  const mutation = useServiceMutation({
    mutationFn: (v: Change) =>
      v.kind === "REVOKE" ? revokeOverride(id, v.override.id, v.reason) : createOverride(id, v),
    invalidate: [eligibilityKey],
    onSuccess: (result, v) => {
      toast.success(t(`done.${v.kind}`), {
        description: tRecheck(result.eligible ? "doneYes" : "doneNo", { name }),
      });
      close();
    },
    onError: (error, v) => {
      // 409: someone else changed it, or it ended on its own. Say so and show the page as it is now.
      if (isServiceError(error) && error.code === "CONFLICT") {
        const code = apiCode(error);
        toast.error(
          code === "ELIGIBILITY_OVERRIDE_EXPIRED"
            ? t("refused.expired")
            : code === "ELIGIBILITY_OVERRIDE_ALREADY_REVOKED"
              ? t("refused.revoked")
              : v.kind === "REVOKE"
                ? t("refused.changed")
                : t(`refused.exists.${v.kind}`),
        );
        void client.invalidateQueries({ queryKey: eligibilityKey });
        close();
        return;
      }
      setProblem(
        isServiceError(error) && error.code === "FORBIDDEN"
          ? t("superOnly")
          : problemOf(error).message,
      );
    },
  });
  const dialog = {
    name,
    pending: mutation.isPending,
    problem,
    onClose: () => !mutation.isPending && close(),
  };

  return (
    <DetailSection title={t("title")} icon={SlidersHorizontal}>
      <div className="flex flex-col gap-4">
        <OverrideList
          items={data.overrides}
          action={(o) =>
            allowed &&
            isActive(o) &&
            !!o.id && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => start({ kind: "REVOKE", override: o })}
              >
                <Undo2 aria-hidden />
                {t("revoke")}
              </Button>
            )
          }
        />
        {(canBlock || canExempt) && (
          <div className="flex flex-wrap gap-2">
            {canBlock && (
              <Button size="sm" variant="warning" onClick={() => start({ kind: "BLOCK" })}>
                <Ban aria-hidden />
                {t("block")}
              </Button>
            )}
            {canExempt && (
              <Button size="sm" variant="outline" onClick={() => start({ kind: "EXEMPTION" })}>
                <ShieldOff aria-hidden />
                {t("exempt")}
              </Button>
            )}
          </div>
        )}
        {allowed &&
          !data.eligible &&
          !has("BLOCK") &&
          !has("EXEMPTION") &&
          options.length === 0 && (
            <p className="text-xs text-muted-foreground">{t("noExemption")}</p>
          )}
        {!allowed && <p className="text-xs text-muted-foreground">{t("superOnly")}</p>}
      </div>

      {(open?.kind === "BLOCK" || open?.kind === "EXEMPTION") && (
        <AddDialog
          {...dialog}
          kind={open.kind}
          options={options}
          onConfirm={(input) => {
            setProblem(null);
            mutation.mutate(input);
          }}
        />
      )}
      {open?.kind === "REVOKE" && (
        <RevokeDialog
          {...dialog}
          override={open.override}
          onConfirm={(reason) => {
            setProblem(null);
            mutation.mutate({ kind: "REVOKE", override: open.override, reason });
          }}
        />
      )}
    </DetailSection>
  );
}

type DialogProps = {
  name: string;
  pending: boolean;
  problem: string | null;
  onClose: () => void;
};

/** A text field with its hint, or what is wrong once something is typed. */
function TextField({
  id,
  label,
  value,
  onChange,
  max,
  hint,
  error,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  max: number;
  hint: string;
  error: string | null;
  disabled: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        id={id}
        rows={2}
        maxLength={max}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        aria-invalid={!!error || undefined}
      />
      <p className={cn("text-xs", error ? "text-destructive" : "text-muted-foreground")}>
        {error ?? hint}
      </p>
    </div>
  );
}

/** Block or exception: the reason, an optional note, an optional start and end. */
function AddDialog({
  kind,
  options,
  name,
  pending,
  problem,
  onClose,
  onConfirm,
}: DialogProps & {
  kind: "BLOCK" | "EXEMPTION";
  options: ExemptionCode[];
  onConfirm: (input: OverrideInput) => void;
}) {
  const t = useTranslations("eligibility.detail.overrides");
  const tAll = useTranslations();
  const label = useReasonLabel();
  const id = useId();
  // A single possible reason is already ticked.
  const [codes, setCodes] = useState<ExemptionCode[]>(options.length === 1 ? options : []);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [now] = useState(() => Date.now());

  const reasonError = reason ? overrideReasonProblem(reason) : null;
  const noteError = overrideNoteProblem(note);
  const when = { startsAt: startsAt || undefined, expiresAt: expiresAt || undefined };
  const whenError = overrideWhenProblem(when);
  const ready =
    !overrideReasonProblem(reason) &&
    !noteError &&
    !whenError &&
    (kind === "BLOCK" || codes.length > 0);

  return (
    <AlertDialog open onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent className="max-h-[90dvh] overflow-y-auto data-[size=default]:sm:max-w-xl">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t(kind === "BLOCK" ? "blockTitle" : "exemptTitle", { name })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t(kind === "BLOCK" ? "blockBody" : "exemptBody")}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {kind === "EXEMPTION" && (
          <fieldset className="flex flex-col gap-2.5" disabled={pending}>
            <legend className="mb-2 text-sm font-medium">{t("choose")}</legend>
            {options.map((code) => (
              <div key={code} className="flex items-start gap-2">
                <Checkbox
                  id={`${id}-${code}`}
                  className="mt-0.5"
                  checked={codes.includes(code)}
                  onCheckedChange={(on) =>
                    setCodes((list) =>
                      on === true ? [...list, code] : list.filter((c) => c !== code),
                    )
                  }
                />
                <Label htmlFor={`${id}-${code}`} className="leading-5 font-normal">
                  {label({ code, message: "" })}
                </Label>
              </div>
            ))}
          </fieldset>
        )}

        <TextField
          id={`${id}-reason`}
          label={t("form.reason")}
          value={reason}
          onChange={setReason}
          max={OVERRIDE_REASON_MAX}
          hint={t("reasonHint")}
          error={reasonError ? t(`form.reason_${reasonError}`) : null}
          disabled={pending}
        />
        <TextField
          id={`${id}-note`}
          label={t("form.note")}
          value={note}
          onChange={setNote}
          max={OVERRIDE_NOTE_MAX}
          hint={t("form.noteHint")}
          error={noteError ? t(`form.note_${noteError}`) : null}
          disabled={pending}
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-start`}>{t("form.startsAt")}</Label>
            <Input
              id={`${id}-start`}
              type="datetime-local"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              disabled={pending}
            />
            <p className="text-xs text-muted-foreground">{t("form.startsHint")}</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-end`}>{t("form.expiresAt")}</Label>
            <Input
              id={`${id}-end`}
              type="datetime-local"
              min={startsAt || localInput(now)}
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              disabled={pending}
              aria-invalid={!!whenError || undefined}
            />
            <p className={cn("text-xs", whenError ? "text-destructive" : "text-muted-foreground")}>
              {whenError === "order"
                ? t(startsAt ? "form.endBeforeStart" : "form.endPast")
                : whenError
                  ? t("form.badDate")
                  : t(kind === "BLOCK" ? "form.endsHintBlock" : "form.endsHint")}
            </p>
          </div>
        </div>

        {problem && <InlineAlert tone="danger">{problem}</InlineAlert>}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{tAll("common.cancel")}</AlertDialogCancel>
          <Button
            variant={kind === "BLOCK" ? "warning" : "default"}
            disabled={pending || !ready}
            onClick={() =>
              onConfirm(
                kind === "BLOCK"
                  ? { kind, reason, note, ...when }
                  : { kind, reason, note, reasonCodes: codes, ...when },
              )
            }
          >
            {pending ? tAll("dialogs.working") : t(kind === "BLOCK" ? "block" : "exempt")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function RevokeDialog({
  override,
  name,
  pending,
  problem,
  onClose,
  onConfirm,
}: DialogProps & { override: EligibilityOverride; onConfirm: (reason: string) => void }) {
  const t = useTranslations("eligibility.detail.overrides");
  const tAll = useTranslations();
  const id = useId();
  const [reason, setReason] = useState("");
  const exemption = override.kind === "EXEMPTION";
  const error = reason ? overrideReasonProblem(reason) : null;
  return (
    <AlertDialog open onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t(exemption ? "revokeExemptTitle" : "revokeBlockTitle", { name })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t(exemption ? "revokeExemptBody" : "revokeBlockBody")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <TextField
          id={`${id}-reason`}
          label={t("form.reason")}
          value={reason}
          onChange={setReason}
          max={OVERRIDE_REASON_MAX}
          hint={t("reasonHint")}
          error={error ? t(`form.reason_${error}`) : null}
          disabled={pending}
        />
        {problem && <InlineAlert tone="danger">{problem}</InlineAlert>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{tAll("common.cancel")}</AlertDialogCancel>
          <Button
            variant={exemption ? "destructive" : "default"}
            disabled={pending || !!overrideReasonProblem(reason)}
            onClick={() => onConfirm(reason)}
          >
            {pending ? tAll("dialogs.working") : t("revoke")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Blocks and exceptions, the ones in force first. */
function OverrideList({
  items,
  action,
}: {
  items: EligibilityOverride[];
  action: (o: EligibilityOverride) => React.ReactNode;
}) {
  const t = useTranslations("eligibility.detail.overrides");
  const format = useFormat();
  const label = useReasonLabel();
  if (!items.length) return <p className="text-sm text-muted-foreground">{t("empty")}</p>;
  const when = (iso: string | null, by: string) =>
    [iso && format.dateTime(iso), by].filter(Boolean).join(" · ") || "—";
  const kind = (o: EligibilityOverride) =>
    o.kind === "BLOCK" || o.kind === "EXEMPTION" ? t(`kind.${o.kind}`) : humanizeCode(o.kind);
  const status = (o: EligibilityOverride) =>
    isLater(o)
      ? t("status.LATER")
      : o.status === "ACTIVE" || o.status === "REVOKED" || o.status === "EXPIRED"
        ? t(`status.${o.status}`)
        : humanizeCode(o.status);
  // A start more than a minute after it was added was chosen, so it is worth showing.
  const chosenStart = (o: EligibilityOverride) =>
    !!o.startsAt && (!o.createdAt || Date.parse(o.startsAt) - Date.parse(o.createdAt) > 60_000);
  const sorted = [...items].sort((a, b) => Number(isActive(b)) - Number(isActive(a)));
  return (
    <ul className="flex flex-col gap-3">
      {sorted.map((o, i) => (
        <li key={o.id || i} className="flex flex-col gap-3 rounded-lg border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm font-semibold">
              {kind(o)}
              <Badge variant={isActive(o) ? "warning" : "neutral"}>{status(o)}</Badge>
            </span>
            {action(o)}
          </div>
          <KeyValueGrid
            items={[
              { label: t("reason"), value: o.reason },
              { label: t("added"), value: when(o.createdAt, o.by) },
              ...(o.reasonCodes.length
                ? [
                    {
                      label: t("covers"),
                      value: o.reasonCodes.map((code) => label({ code, message: "" })).join(", "),
                    },
                  ]
                : []),
              ...(chosenStart(o)
                ? [{ label: t("starts"), value: format.dateTime(o.startsAt ?? "") }]
                : []),
              ...(o.expiresAt ? [{ label: t("until"), value: format.dateTime(o.expiresAt) }] : []),
              ...(o.note ? [{ label: t("note"), value: o.note }] : []),
              ...(o.revokedAt || o.revokedBy || o.revokeReason
                ? [
                    { label: t("revoked"), value: when(o.revokedAt, o.revokedBy) },
                    { label: t("revokeReason"), value: o.revokeReason },
                  ]
                : []),
            ]}
          />
        </li>
      ))}
    </ul>
  );
}
