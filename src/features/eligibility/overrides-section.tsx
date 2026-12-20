"use client";

import { useId, useState } from "react";
import { Ban, ShieldOff, SlidersHorizontal, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { KeyValueGrid } from "@/components/detail/detail-parts";
import { DetailSection } from "@/components/detail/food-detail";
import { usePermission } from "@/components/session/permissions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ReasonDialog, type ReasonValues } from "@/features/reviews/reason-dialog";
import { useReviewProblem, type ReviewProblem } from "@/features/reviews/review-problem";
import { useServiceMutation } from "@/hooks/queries/use-service-mutation";
import { useFormat } from "@/lib/use-format";
import {
  createOverride,
  exemptionOptions,
  humanizeCode,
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

const isActive = (o: EligibilityOverride) => o.status === "ACTIVE";

/**
 * Admin decisions on top of the rules (module 4 plan MA6): "Block from rides"
 * (not the account Block: that one is on the driver page and ends their
 * sessions), "Allow an exception" for the few reasons the API lets an admin
 * ignore, and Revoke. Blocking needs `drivers:suspend`, exceptions
 * `drivers:approve`; revoking needs the same as adding.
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
  const allowed = usePermission();
  const problemOf = useReviewProblem();
  const label = useReasonLabel();
  const fieldId = useId();
  const [open, setOpen] = useState<Open | null>(null);
  const [codes, setCodes] = useState<ExemptionCode[]>([]);
  const [problem, setProblem] = useState<ReviewProblem | null>(null);

  const canBlock = allowed("drivers", "suspend");
  const canExempt = allowed("drivers", "approve");
  const canRevoke = (o: EligibilityOverride) =>
    isActive(o) && !!o.id && (o.kind === "EXEMPTION" ? canExempt : canBlock);
  const blocked = data.overrides.some((o) => isActive(o) && o.kind === "BLOCK");
  const options = exemptionOptions(data);

  const close = () => {
    setOpen(null);
    setProblem(null);
  };
  const start = (next: Open) => {
    // A single possible reason is already ticked.
    setCodes(options.length === 1 ? options : []);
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
    onError: (error) => setProblem(problemOf(error)),
  });
  const confirm = ({ reason, note }: ReasonValues) => {
    if (!open) return;
    setProblem(null);
    if (open.kind === "REVOKE") return mutation.mutate({ ...open, reason });
    const text = { reason, ...(note && { note }) };
    mutation.mutate(
      open.kind === "BLOCK"
        ? { kind: "BLOCK", ...text }
        : { kind: "EXEMPTION", ...text, reasonCodes: codes },
    );
  };
  const shared = {
    open: true,
    needsReason: true,
    reasonHint: t("reasonHint"),
    noteText: { label: tRecheck("note"), hint: tRecheck("noteHint") },
    pending: mutation.isPending,
    problem,
    onConfirm: confirm,
    onClose: close,
  };

  return (
    <DetailSection title={t("title")} icon={SlidersHorizontal}>
      <div className="flex flex-col gap-4">
        <OverrideList
          items={data.overrides}
          action={(o) =>
            canRevoke(o) && (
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
        {((canBlock && !blocked) || (canExempt && options.length > 0)) && (
          <div className="flex flex-wrap gap-2">
            {canBlock && !blocked && (
              <Button size="sm" variant="warning" onClick={() => start({ kind: "BLOCK" })}>
                <Ban aria-hidden />
                {t("block")}
              </Button>
            )}
            {canExempt && options.length > 0 && (
              <Button size="sm" variant="outline" onClick={() => start({ kind: "EXEMPTION" })}>
                <ShieldOff aria-hidden />
                {t("exempt")}
              </Button>
            )}
          </div>
        )}
        {canExempt && !data.eligible && !blocked && options.length === 0 && (
          <p className="text-xs text-muted-foreground">{t("noExemption")}</p>
        )}
      </div>

      {open?.kind === "BLOCK" && (
        <ReasonDialog
          {...shared}
          title={t("blockTitle", { name })}
          description={t("blockBody")}
          confirmLabel={t("block")}
          tone="warning"
          withNote
        />
      )}
      {open?.kind === "EXEMPTION" && (
        <ReasonDialog
          {...shared}
          title={t("exemptTitle", { name })}
          description={t("exemptBody")}
          confirmLabel={t("exempt")}
          withNote
          ready={codes.length > 0}
        >
          <fieldset className="flex flex-col gap-2.5" disabled={mutation.isPending}>
            <legend className="mb-2 text-sm font-medium">{t("choose")}</legend>
            {options.map((code) => (
              <div key={code} className="flex items-start gap-2">
                <Checkbox
                  id={`${fieldId}-${code}`}
                  className="mt-0.5"
                  checked={codes.includes(code)}
                  onCheckedChange={(on) =>
                    setCodes((now) =>
                      on === true ? [...now, code] : now.filter((c) => c !== code),
                    )
                  }
                />
                <Label htmlFor={`${fieldId}-${code}`} className="leading-5 font-normal">
                  {label({ code, message: "" })}
                </Label>
              </div>
            ))}
          </fieldset>
        </ReasonDialog>
      )}
      {open?.kind === "REVOKE" && (
        <ReasonDialog
          {...shared}
          title={t(open.override.kind === "EXEMPTION" ? "revokeExemptTitle" : "revokeBlockTitle", {
            name,
          })}
          description={t(
            open.override.kind === "EXEMPTION" ? "revokeExemptBody" : "revokeBlockBody",
          )}
          confirmLabel={t("revoke")}
          tone={open.override.kind === "EXEMPTION" ? "destructive" : "default"}
        />
      )}
    </DetailSection>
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
    o.status === "ACTIVE" || o.status === "REVOKED" || o.status === "EXPIRED"
      ? t(`status.${o.status}`)
      : humanizeCode(o.status);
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
