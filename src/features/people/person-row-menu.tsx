"use client";

import { useState } from "react";
import type { QueryKey } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { RowMenu } from "@/components/page/list-parts";
import { usePermission } from "@/components/session/permissions";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import type { ModuleKey } from "@/config/nav";
import { BlockControl, isBlocked } from "@/features/reviews/block-control";
import type { AccountStatus, StatusChange, UserRole } from "@/lib/api/review-types";
import { StatusControl, useStatusChanges } from "./status-control";

const ITEM_CLASS: Record<StatusChange, string | undefined> = {
  SUSPENDED: "text-orange-600 focus:text-orange-700",
  DEACTIVATED: "text-destructive focus:text-destructive",
  ACTIVE: undefined,
};
const ITEM_KEY = { SUSPENDED: "suspend", DEACTIVATED: "deactivate", ACTIVE: "reactivate" } as const;

/**
 * A person's ⋮ menu on a live list (design_plan.md X5), as on Deligo Food:
 * View details · Block (or Unblock) · Suspend / Deactivate / Reactivate
 * (plan PA1). Each item opens the same confirm dialog as the detail page; the
 * dialogs live outside the menu so they survive the menu closing.
 */
export function PersonRowMenu({
  userId,
  name,
  role,
  accountStatus,
  viewHref,
  module,
  invalidate,
  canBlock = true,
}: {
  userId: string;
  name: string;
  role: UserRole;
  accountStatus: AccountStatus;
  viewHref: `/${string}`;
  module: ModuleKey;
  invalidate: QueryKey[];
  canBlock?: boolean;
}) {
  const t = useTranslations();
  const allowed = usePermission();
  const [blockOpen, setBlockOpen] = useState(false);
  const [change, setChange] = useState<StatusChange | null>(null);
  const mayChange = allowed(module, "suspend");
  // Never Block a deactivated account: it is reactivated instead.
  const showBlock = canBlock && mayChange && accountStatus !== "DEACTIVATED";
  const changes = useStatusChanges({ id: userId, role, accountStatus });
  const showStatus = mayChange && changes.length > 0;
  const blocked = isBlocked(accountStatus);
  return (
    <>
      <RowMenu viewHref={viewHref} label={t("data.rowActions")}>
        {showBlock && (
          <DropdownMenuItem
            onSelect={() => setBlockOpen(true)}
            className={blocked ? undefined : "text-orange-600 focus:text-orange-700"}
          >
            {t(blocked ? "review.block.unblock" : "review.block.block")}
          </DropdownMenuItem>
        )}
        {showStatus &&
          changes.map((c) => (
            <DropdownMenuItem key={c} onSelect={() => setChange(c)} className={ITEM_CLASS[c]}>
              {t(`people.status.${ITEM_KEY[c]}`)}
            </DropdownMenuItem>
          ))}
      </RowMenu>
      {showBlock && (
        <BlockControl
          userId={userId}
          name={name}
          accountStatus={accountStatus}
          module={module}
          invalidate={invalidate}
          open={blockOpen}
          onOpenChange={setBlockOpen}
          trigger={false}
        />
      )}
      {showStatus && (
        <StatusControl
          userId={userId}
          name={name}
          role={role}
          accountStatus={accountStatus}
          module={module}
          invalidate={invalidate}
          trigger={false}
          change={change}
          onChangeDone={() => setChange(null)}
        />
      )}
    </>
  );
}
