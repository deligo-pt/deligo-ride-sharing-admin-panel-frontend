"use client";

import { useState } from "react";
import type { QueryKey } from "@tanstack/react-query";
import { PauseCircle, RotateCcw, UserX } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { usePermission } from "@/components/session/permissions";
import { useSession } from "@/components/session/session-provider";
import { Button } from "@/components/ui/button";
import type { ModuleKey } from "@/config/nav";
import { useServiceMutation } from "@/hooks/queries/use-service-mutation";
import { ReasonDialog } from "@/features/reviews/reason-dialog";
import { useReviewProblem, type ReviewProblem } from "@/features/reviews/review-problem";
import type { AccountStatus, UserRole } from "@/lib/api/review-types";
import {
  changeUserStatus,
  hasBlockFor,
  statusChangesFor,
  type StatusChange,
} from "@/services/people";

const VERB: Record<StatusChange, "suspend" | "deactivate" | "reactivate"> = {
  SUSPENDED: "suspend",
  DEACTIVATED: "deactivate",
  ACTIVE: "reactivate",
};
const ICON = { SUSPENDED: PauseCircle, DEACTIVATED: UserX, ACTIVE: RotateCcw } as const;
// Food's colours: orange to pause, red to close, plain to undo.
const TONE = { SUSPENDED: "warning", DEACTIVATED: "destructive", ACTIVE: "outline" } as const;

/** The status buttons this admin may use on this account (plan PA1). */
export function useStatusChanges(target: {
  id: string;
  role: UserRole;
  accountStatus: AccountStatus;
}): StatusChange[] {
  const { session } = useSession();
  return statusChangesFor(
    target,
    { id: session.adminId, isSuperAdmin: session.role === "SUPER_ADMIN" },
    { hasBlock: hasBlockFor(target.role) },
  );
}

/**
 * Suspend / Reactivate / Deactivate one account (plan PA1, doc 03 §3):
 * `PATCH /users/:id/status` with an optional reason (≤ 500, sent with the
 * account notice). Suspend and deactivate end every session at once.
 *
 * Which buttons show comes from `statusChangesFor`: drivers and operators
 * keep Block / Unblock as their suspend, so they only get Deactivate /
 * Reactivate here; nothing ever stacks one status on another. Needs
 * `<module>:suspend`, like Block.
 *
 * Controlled mode (`change` + `onChangeDone`, `trigger={false}`) renders only
 * the dialog, for the items of a row's ⋮ menu.
 */
export function StatusControl({
  userId,
  name,
  role,
  accountStatus,
  module,
  invalidate,
  size = "default",
  trigger = true,
  change: changeProp,
  onChangeDone,
}: {
  userId: string;
  name: string;
  role: UserRole;
  accountStatus: AccountStatus;
  module: ModuleKey;
  invalidate: QueryKey[];
  size?: "default" | "sm";
  trigger?: boolean;
  change?: StatusChange | null;
  onChangeDone?: () => void;
}) {
  const t = useTranslations("people.status");
  const allowed = usePermission();
  const problemOf = useReviewProblem();
  const changes = useStatusChanges({ id: userId, role, accountStatus });
  const [changeState, setChangeState] = useState<StatusChange | null>(null);
  const change = changeProp !== undefined ? changeProp : changeState;
  const [problem, setProblem] = useState<ReviewProblem | null>(null);

  const close = () => {
    setChangeState(null);
    setProblem(null);
    onChangeDone?.();
  };
  const mutation = useServiceMutation({
    mutationFn: (v: { status: StatusChange; reason: string }) =>
      changeUserStatus({ userId, role, status: v.status, reason: v.reason }),
    invalidate,
    onSuccess: (result, v) => {
      const verb = VERB[v.status];
      // The API restores earlier states; say so when it lands elsewhere.
      const differs = result.accountStatus !== v.status;
      toast.success(t(`${verb}Done`, { name }), {
        description: differs
          ? t("landedOn", { status: t(`state.${result.accountStatus}`) })
          : t(`${verb}After`),
      });
      close();
    },
    onError: (error) => setProblem(problemOf(error)),
  });

  if (!allowed(module, "suspend") || changes.length === 0) return null;
  const verb = change ? VERB[change] : null;

  return (
    <>
      {trigger &&
        changes.map((c) => {
          const Icon = ICON[c];
          return (
            <Button
              key={c}
              variant={TONE[c]}
              size={size}
              onClick={() => setChangeState(c)}
              disabled={mutation.isPending}
            >
              <Icon aria-hidden />
              {t(VERB[c])}
            </Button>
          );
        })}
      <ReasonDialog
        open={!!change && changes.includes(change)}
        title={verb ? t(`${verb}Title`, { name }) : ""}
        description={verb ? t(`${verb}Body`) : undefined}
        warning={change === "DEACTIVATED" ? t("deactivateWarning") : undefined}
        confirmLabel={verb ? t(verb) : ""}
        tone={
          change === "DEACTIVATED" ? "destructive" : change === "SUSPENDED" ? "warning" : "default"
        }
        optionalReason={{ hint: t("reasonHint") }}
        pending={mutation.isPending}
        problem={problem}
        onConfirm={({ reason }) => change && mutation.mutate({ status: change, reason })}
        onClose={close}
      />
    </>
  );
}
