"use client";

import { Ban, PowerOff, RotateCcw, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { ReasonDialog } from "@/features/reviews/reason-dialog";
import {
  needsReason,
  STATUS_ACTIONS,
  statusActionsFor,
  type VehicleStatusAction,
} from "@/lib/api/vehicle-review";
import type { VehicleDetail } from "@/lib/api/vehicle-types";
import { changeVehicleStatus } from "@/services/people";
import { useDecision } from "./vehicle-review";

const LOOK = {
  deactivate: { icon: PowerOff, button: "outline", tone: "destructive" },
  suspend: { icon: Ban, button: "warning", tone: "warning" },
  reactivate: { icon: RotateCcw, button: "default", tone: "default" },
  reinstate: { icon: Undo2, button: "success", tone: "success" },
} as const satisfies Record<VehicleStatusAction, unknown>;

/** Suspend, deactivate, and bring back (module 6 plan VA4). */
export function VehicleStatusActions({ v }: { v: VehicleDetail }) {
  const t = useTranslations("people.vehicle.status");
  const { open, setOpen, close, problem, setProblem, mutation } = useDecision(
    (values: { action: VehicleStatusAction; text: string }) =>
      changeVehicleStatus({ id: v.id, ...values }),
    ({ action }) => t(`${action}.done`),
  );
  const asking = STATUS_ACTIONS.find((a) => a === open);
  const name = [[v.brand, v.model].filter(Boolean).join(" "), v.plate && `(${v.plate})`]
    .filter(Boolean)
    .join(" ");
  return (
    <>
      {statusActionsFor(v).map((action) => {
        const { icon: Icon, button } = LOOK[action];
        return (
          <Button key={action} variant={button} onClick={() => setOpen(action)}>
            <Icon aria-hidden />
            {t(`${action}.button`)}
          </Button>
        );
      })}
      {asking && (
        <ReasonDialog
          open
          title={t(`${asking}.title`, { name })}
          description={t(`${asking}.body`)}
          confirmLabel={t(`${asking}.button`)}
          tone={LOOK[asking].tone}
          needsReason={needsReason(asking)}
          reasonHint={t("reasonHint")}
          optionalReason={needsReason(asking) ? undefined : { hint: t("noteHint"), whole: true }}
          warning={needsReason(asking) ? t("effects") : undefined}
          pending={mutation.isPending}
          problem={problem}
          onConfirm={({ reason }) => {
            setProblem(null);
            mutation.mutate({ action: asking, text: reason });
          }}
          onClose={close}
        />
      )}
    </>
  );
}
