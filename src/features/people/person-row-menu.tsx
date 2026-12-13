"use client";

import { useState } from "react";
import type { QueryKey } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { RowMenu } from "@/components/page/list-parts";
import { usePermission } from "@/components/session/permissions";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import type { ModuleKey } from "@/config/nav";
import { BlockControl, isBlocked } from "@/features/reviews/block-control";
import type { AccountStatus } from "@/lib/api/review-types";

/**
 * A person's ⋮ menu on a live list (design_plan.md X5), as on Deligo Food:
 * View details · Block (or Unblock). Block opens the same confirm dialog as
 * the detail page; it lives outside the menu so it survives the menu closing.
 */
export function PersonRowMenu({
  userId,
  name,
  accountStatus,
  viewHref,
  module,
  invalidate,
  canBlock = true,
}: {
  userId: string;
  name: string;
  accountStatus: AccountStatus;
  viewHref: `/${string}`;
  module: ModuleKey;
  invalidate: QueryKey[];
  canBlock?: boolean;
}) {
  const t = useTranslations();
  const allowed = usePermission();
  const [blockOpen, setBlockOpen] = useState(false);
  const showBlock = canBlock && allowed(module, "suspend");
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
    </>
  );
}
