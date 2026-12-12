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
 * the previous state and may return a `note` (e.g. sent back to review), shown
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
}: {
  userId: string;
  name: string;
  accountStatus: AccountStatus;
  module: ModuleKey;
  invalidate: QueryKey[];
  size?: "default" | "sm";
  onDone?: () => void;
}) {
  const t = useTranslations("review.block");
  const allowed = usePermission();
  const problemOf = useReviewProblem();
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<ReviewProblem | null>(null);
  const blocked = isBlocked(accountStatus);

  const close = () => {
    setOpen(false);
    setProblem(null);
  };
  const mutation = useServiceMutation({
    mutationFn: (v: { userId: string; name: string; block: boolean }) =>
      v.block ? blockUser(v.userId) : unblockUser(v.userId),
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

  if (!allowed(module, "suspend")) return null;

  return (
    <>
      <Button
        variant="outline"
        size={size}
        className={blocked ? undefined : "text-destructive hover:text-destructive"}
        onClick={() => setOpen(true)}
        disabled={mutation.isPending}
      >
        {blocked ? <RotateCcw aria-hidden /> : <Ban aria-hidden />}
        {t(blocked ? "unblock" : "block")}
      </Button>
      <ReasonDialog
        open={open}
        title={t(blocked ? "unblockTitle" : "blockTitle", { name })}
        description={t(blocked ? "unblockBody" : "blockBody")}
        confirmLabel={t(blocked ? "unblock" : "block")}
        tone={blocked ? "default" : "destructive"}
        pending={mutation.isPending}
        problem={problem}
        onConfirm={() => mutation.mutate({ userId, name, block: !blocked })}
        onClose={close}
      />
    </>
  );
}
