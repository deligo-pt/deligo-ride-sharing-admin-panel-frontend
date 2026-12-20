"use client";

import { useState } from "react";
import type { QueryKey } from "@tanstack/react-query";
import { Ban, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { usePermission } from "@/components/session/permissions";
import { Button } from "@/components/ui/button";
import type { ModuleKey } from "@/config/nav";
import { useServiceMutation } from "@/hooks/queries/use-service-mutation";
import { blockUser, unblockUser, type AccountStatus } from "@/services/registration-review";
import { ReasonDialog } from "./reason-dialog";
import { useReviewProblem, type ReviewProblem } from "./review-problem";

/** A blocked account is suspended or deactivated; Unblock restores the state before it. */
export const isBlocked = (status: AccountStatus) =>
  status === "SUSPENDED" || status === "DEACTIVATED";

/**
 * Block / Unblock one driver or fleet manager (admin_plan.md R7, guide §8):
 * `PATCH /kyc/:userId/block-user` ends every session; `unblock-user` restores
 * the previous state (both need a reason and step-up) and may return a `note` (e.g. sent back to review), shown
 * in the toast. 400 (already blocked / not blocked) and 403 (yourself) come
 * back as the API's sentence inside the dialog. Needs `<module>:suspend`.
 */
export function BlockControl({
  userId,
  name,
  accountStatus,
  module,
  invalidate,
  size = "default",
  onDone,
  open: openProp,
  onOpenChange,
  trigger = true,
}: {
  userId: string;
  name: string;
  accountStatus: AccountStatus;
  module: ModuleKey;
  invalidate: QueryKey[];
  size?: "default" | "sm";
  onDone?: () => void;
  /**
   * Controlled dialog, for a Block item in a row's ⋮ menu (design_plan.md X5):
   * the menu sets `open`, this renders only the dialog (`trigger={false}`), so
   * it outlives the closing menu.
   */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: boolean;
}) {
  const t = useTranslations("review.block");
  const allowed = usePermission();
  const problemOf = useReviewProblem();
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };
  const [problem, setProblem] = useState<ReviewProblem | null>(null);
  const blocked = isBlocked(accountStatus);

  const close = () => {
    setOpen(false);
    setProblem(null);
  };
  const mutation = useServiceMutation({
    mutationFn: (v: { userId: string; name: string; block: boolean; reason: string }) =>
      v.block ? blockUser(v.userId, v.reason) : unblockUser(v.userId, v.reason),
    invalidate,
    onSuccess: (result, v) => {
      const message = t(v.block ? "blocked" : "unblocked", { name: v.name });
      if (result.note) toast.success(message, { description: t("note", { note: result.note }) });
      else toast.success(message);
      close();
      onDone?.();
    },
    onError: (error) => setProblem(problemOf(error)),
  });

  // A deactivated account is reactivated, never blocked on top (plan PA1:
  // the API would then restore it to DEACTIVATED, not ACTIVE).
  if (!allowed(module, "suspend") || accountStatus === "DEACTIVATED") return null;

  return (
    <>
      {trigger && (
        <Button
          // Deligo Food: orange Block, plain Unblock.
          variant={blocked ? "outline" : "warning"}
          size={size}
          onClick={() => setOpen(true)}
          disabled={mutation.isPending}
        >
          {blocked ? <RotateCcw aria-hidden /> : <Ban aria-hidden />}
          {t(blocked ? "unblock" : "block")}
        </Button>
      )}
      <ReasonDialog
        open={open}
        title={t(blocked ? "unblockTitle" : "blockTitle", { name })}
        description={t(blocked ? "unblockBody" : "blockBody")}
        confirmLabel={t(blocked ? "unblock" : "block")}
        tone={blocked ? "default" : "warning"}
        pending={mutation.isPending}
        problem={problem}
        needsReason
        reasonHint={t("reasonHint")}
        onConfirm={({ reason }) => mutation.mutate({ userId, name, block: !blocked, reason })}
        onClose={close}
      />
    </>
  );
}
