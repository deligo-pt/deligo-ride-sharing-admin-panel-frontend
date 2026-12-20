"use client";

import { useQuery } from "@tanstack/react-query";
import { UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { KeyValueGrid } from "@/components/detail/detail-parts";
import { DetailSection } from "@/components/detail/food-detail";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { ErrorState } from "@/components/feedback/states";
import { useSession } from "@/components/session/session-provider";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { isApiAuth } from "@/lib/api/config";
import { getMyProfile } from "@/services/account";

export const myProfileKey = ["account", "me"] as const;

/**
 * The signed-in admin's own account (plan PA3, doc 03 admin guide §1),
 * live from `GET /profile/me`. Read-only: the API has no admin profile
 * update. In the demo (no real sign-in) it shows the session instead.
 */
export function MyAccountCard() {
  const t = useTranslations("settings.account");
  const tRoles = useTranslations("roles");
  const { session } = useSession();
  const live = isApiAuth();
  const query = useQuery({ queryKey: myProfileKey, queryFn: getMyProfile, enabled: live });
  const me = query.data;
  // The panel role (Super Admin / Operations Admin) from the session, which
  // maps the API's ADMIN / SUPER_ADMIN the same way the sign-in does.
  const role = tRoles(session.accountRole ?? session.role);

  const verified = (yes: boolean) => (
    <Badge variant={yes ? "success" : "neutral"} className="text-micro h-5">
      {t(yes ? "verified" : "notVerified")}
    </Badge>
  );

  return (
    <DetailSection title={t("title")} icon={UserRound}>
      <div className="flex flex-col gap-4">
        {!live ? (
          <KeyValueGrid
            items={[
              { label: t("name"), value: session.name },
              { label: t("email"), value: session.email },
              { label: t("role"), value: role },
            ]}
          />
        ) : query.isPending ? (
          <Skeleton className="h-32 w-full" />
        ) : query.isError || !me ? (
          <ErrorState
            error={query.error}
            title={t("loadFailed")}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <KeyValueGrid
            items={[
              { label: t("name"), value: me.name },
              { label: t("role"), value: role },
              {
                label: t("email"),
                value: me.email ? (
                  <span className="inline-flex flex-wrap items-center gap-2">
                    {me.email}
                    {verified(me.emailVerified)}
                  </span>
                ) : (
                  ""
                ),
              },
              {
                label: t("phone"),
                value: me.phone ? (
                  <span className="inline-flex flex-wrap items-center gap-2">
                    {me.phone}
                    {verified(me.phoneVerified)}
                  </span>
                ) : (
                  ""
                ),
              },
              { label: t("language"), value: me.language ? t(`languages.${me.language}`) : "" },
              {
                label: t("accountId"),
                value: <span className="font-mono text-xs break-all">{me.id}</span>,
              },
            ]}
          />
        )}
        <InlineAlert tone="info">{t("readOnly")}</InlineAlert>
      </div>
    </DetailSection>
  );
}
