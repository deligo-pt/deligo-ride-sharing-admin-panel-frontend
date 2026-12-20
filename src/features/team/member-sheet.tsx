"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Ban, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { KeyValueGrid } from "@/components/detail/detail-parts";
import { usePermission } from "@/components/session/permissions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { fleetHref } from "@/features/people/fleet-data";
import { ReasonDialog } from "@/features/reviews/reason-dialog";
import { useReviewProblem, type ReviewProblem } from "@/features/reviews/review-problem";
import { useServiceMutation } from "@/hooks/queries/use-service-mutation";
import { Link } from "@/i18n/navigation";
import { isServiceError } from "@/lib/service-error";
import { useFormat } from "@/lib/use-format";
import { humanizeCode } from "@/services/eligibility";
import {
  canDecideMember,
  decideMember,
  isMemberPermission,
  isMemberStatus,
  MEMBER_PERMISSIONS,
  PERMISSION_GROUPS,
  type MemberDecision,
  type TeamMember,
} from "@/services/team";

export const teamKey = ["fleet-team"] as const;

const VARIANT = {
  INVITED: "info",
  PENDING_VERIFICATION: "info",
  ACTIVE: "success",
  SUSPENDED: "warning",
  DEACTIVATED: "neutral",
  REMOVED: "neutral",
} as const;

/** The status; one we don't know is shown as words. */
export function MemberBadge({ member: m }: { member: TeamMember }) {
  const t = useTranslations("team");
  return (
    <span className="flex flex-wrap gap-1">
      {isMemberStatus(m.status) ? (
        <Badge variant={VARIANT[m.status]}>{t(`status.${m.status}`)}</Badge>
      ) : (
        <Badge variant="neutral">{humanizeCode(m.status) || "—"}</Badge>
      )}
      {m.status === "INVITED" && m.invitationExpired && (
        <Badge variant="danger">{t("expired")}</Badge>
      )}
    </span>
  );
}

export const memberName = (m: TeamMember) => m.user.name || m.user.email || m.id;

/** One team member: dates, what they may do, Suspend and Reactivate. The API has no detail call. */
export function MemberSheet({ member: m, onClose }: { member: TeamMember; onClose: () => void }) {
  const t = useTranslations("team");
  const format = useFormat();
  const name = memberName(m);
  const when = (value: string | null) => (value ? format.dateTime(value) : "");
  const unknown = m.permissions.filter((p) => !isMemberPermission(p));
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-lg">
        <SheetHeader className="border-b">
          <SheetTitle className="pr-8 break-words">{name}</SheetTitle>
          <SheetDescription>{m.fleet.name || t("sheet.noFleet")}</SheetDescription>
          <MemberBadge member={m} />
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-6 p-4">
          <KeyValueGrid
            items={[
              { label: t("sheet.email"), value: m.user.email },
              { label: t("sheet.phone"), value: m.user.phone },
              { label: t("sheet.invited"), value: when(m.invitedAt) },
              { label: t("sheet.activated"), value: when(m.activatedAt) },
              ...(m.status === "SUSPENDED"
                ? [
                    { label: t("sheet.suspended"), value: when(m.suspendedAt) },
                    { label: t("sheet.reason"), value: m.suspensionReason },
                  ]
                : []),
              ...(m.status === "REMOVED"
                ? [
                    { label: t("sheet.removed"), value: when(m.removedAt) },
                    { label: t("sheet.reason"), value: m.removalReason },
                  ]
                : []),
            ]}
          />
          {(m.user.id || m.fleet.id) && (
            <div className="flex flex-wrap gap-2">
              {m.user.id && (
                <Button asChild size="sm" variant="outline">
                  <Link href={fleetHref(m.user.id)}>{t("sheet.account")}</Link>
                </Button>
              )}
              {m.fleet.id && (
                <Button asChild size="sm" variant="outline">
                  <Link href={`/fleet-managers/team?operatorId=${m.fleet.id}`} onClick={onClose}>
                    {t("sheet.sameFleet")}
                  </Link>
                </Button>
              )}
            </div>
          )}
          <section className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold">
              {t("sheet.permissions", { count: m.permissions.length })}
            </h3>
            {m.permissions.length === 0 && (
              <p className="text-sm text-muted-foreground">{t("sheet.noPermissions")}</p>
            )}
            {PERMISSION_GROUPS.map((group) => {
              const has = MEMBER_PERMISSIONS[group].filter((p) => m.permissions.includes(p));
              if (!has.length) return null;
              return (
                <div key={group} className="flex flex-col gap-1.5">
                  <h4 className="text-xs font-medium text-muted-foreground">
                    {t(`group.${group}`)}
                  </h4>
                  <ul className="flex flex-col gap-1 text-sm">
                    {has.map((p) => (
                      <li key={p}>{t(`permission.${p}`)}</li>
                    ))}
                  </ul>
                </div>
              );
            })}
            {unknown.length > 0 && (
              <ul className="flex flex-col gap-1 text-sm">
                {unknown.map((p) => (
                  <li key={p}>{humanizeCode(p)}</li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <Decision member={m} name={name} />
      </SheetContent>
    </Sheet>
  );
}

function Decision({ member: m, name }: { member: TeamMember; name: string }) {
  const t = useTranslations("team.decide");
  const allowed = usePermission();
  const problemOf = useReviewProblem();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState<MemberDecision | null>(null);
  const [problem, setProblem] = useState<ReviewProblem | null>(null);
  const close = () => {
    setOpen(null);
    setProblem(null);
  };
  const mutation = useServiceMutation({
    mutationFn: (v: { decision: MemberDecision; reason: string }) =>
      decideMember(m.id, v.decision, v.reason),
    invalidate: [teamKey],
    onSuccess: (_, v) => {
      toast.success(t(`${v.decision}.done`, { name }));
      close();
    },
    onError: (error) => {
      const p = problemOf(error);
      const code = isServiceError(error) ? error.details?.apiCode : undefined;
      if (code === "OPERATOR_NOT_APPROVED") return setProblem({ ...p, message: t("notApproved") });
      if (!p.reload) return setProblem(p);
      // The owner changed it meanwhile: show what it is now.
      void queryClient.invalidateQueries({ queryKey: teamKey });
      toast.error(t("changed"));
      close();
    },
  });
  const decision = (["suspend", "reactivate"] as const).find((d) => canDecideMember(d, m.status));
  if (!decision || !allowed("fleet", "suspend")) return null;
  const suspend = decision === "suspend";
  return (
    <SheetFooter className="border-t">
      <Button variant={suspend ? "warning" : "success"} onClick={() => setOpen(decision)}>
        {suspend ? <Ban aria-hidden /> : <RotateCcw aria-hidden />}
        {t(`${decision}.button`)}
      </Button>
      {open && (
        <ReasonDialog
          open
          title={t(`${open}.title`, { name })}
          description={t(`${open}.body`)}
          confirmLabel={t(`${open}.button`)}
          tone={open === "suspend" ? "warning" : "success"}
          needsReason={open === "suspend"}
          reasonHint={t("reasonHint")}
          optionalReason={open === "reactivate" ? { hint: t("optionalHint") } : undefined}
          pending={mutation.isPending}
          problem={problem}
          onConfirm={({ reason }) => {
            setProblem(null);
            mutation.mutate({ decision: open, reason });
          }}
          onClose={close}
        />
      )}
    </SheetFooter>
  );
}
