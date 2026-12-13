"use client";

import { useMemo, useState } from "react";
import { Building2, CircleCheck, Settings2, UserRound, UserCog } from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/badges/status-badge";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import {
  ListCard,
  ListToolbar,
  TableRowsSkeleton,
  useClientPaging,
  useMenuTitle,
} from "@/components/page/list-parts";
import { PageBanner } from "@/components/page/page-banner";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { operatorQueueKey } from "@/features/reviews/operator-review-card";
import { Link } from "@/i18n/navigation";
import { ACCOUNT_STATUSES } from "@/lib/api/review-types";
import type { PlatformUser } from "@/services/people";
import {
  FLEET_ROLES,
  fleetHref,
  fleetKey,
  useFleetAccounts,
  useWaitingOperators,
} from "./fleet-data";
import { PersonRowMenu } from "./person-row-menu";
import { useUrlFilter } from "./use-url-filter";

const ALL = "ALL";

/**
 * Fleet accounts from the real API (admin_plan.md R13); search / filters run
 * here. Deligo Food layout (design_plan.md X5). Only TVDE operators can be
 * blocked, as on the detail page.
 */
export function FleetLiveList() {
  const t = useTranslations("people.fleet");
  const tCommon = useTranslations("common");
  const tStatus = useTranslations("status");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<string>(ALL);
  const [account, setAccount] = useUrlFilter("account", ALL, () => undefined);
  const query = useFleetAccounts();
  const waiting = useWaitingOperators();

  const company = (u: PlatformUser) => {
    const c = waiting.data?.get(u.id)?.company;
    return c ? c.tradingName || c.legalName : null;
  };
  const filtered = useMemo(() => {
    const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (query.data ?? []).filter((u) => {
      if (role !== ALL && u.role !== role) return false;
      if (account !== ALL && u.accountStatus !== account) return false;
      const c = waiting.data?.get(u.id)?.company;
      const hay = [u.name, u.email, u.phone, c?.tradingName, c?.legalName]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [query.data, waiting.data, search, role, account]);

  const filtering = !!search || role !== ALL || account !== ALL;
  const paging = useClientPaging(filtered.length, `${search}|${role}|${account}`);
  const rows = paging.pageOf(filtered);
  const reset = (apply: () => void) => apply();
  const clear = () => {
    setSearch("");
    setRole(ALL);
    setAccount(ALL);
  };
  const refresh = () => void Promise.all([query.refetch(), waiting.refetch()]);
  const title = useMenuTitle() ?? t("title");

  const filterSelect = (
    label: string,
    value: string,
    set: (v: string) => void,
    options: { value: string; label: string }[],
  ) => (
    <Select value={value} onValueChange={(v) => reset(() => set(v))}>
      <SelectTrigger className="w-full sm:w-52" aria-label={label}>
        <span className="text-muted-foreground">{label}:</span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{t("any")}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
  const roleLabel = (u: PlatformUser) =>
    u.role === "TVDE_OPERATOR" || u.role === "FLEET_MANAGER" ? t(`roles.${u.role}`) : u.role;
  const Name = ({ u }: { u: PlatformUser }) => (
    <div className="min-w-0">
      <Link
        href={fleetHref(u.id)}
        className="block truncate font-medium hover:text-primary hover:underline"
      >
        {u.name}
      </Link>
      <div className="text-muted-foreground truncate text-xs">
        {[u.name !== u.email && u.email, u.name !== u.phone && u.phone].filter(Boolean).join(" · ")}
      </div>
    </div>
  );
  const Company = ({ u }: { u: PlatformUser }) => {
    if (waiting.isPending) return <Skeleton className="h-4 w-24" />;
    const name = company(u);
    return name ? (
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="truncate">{name}</span>
        <Badge variant="info" className="text-micro h-5">
          {t("waiting")}
        </Badge>
      </div>
    ) : (
      <span className="text-muted-foreground">{t("noCompany")}</span>
    );
  };

  const Menu = ({ u }: { u: PlatformUser }) => (
    <PersonRowMenu
      userId={u.id}
      name={company(u) || u.name}
      accountStatus={u.accountStatus}
      viewHref={fleetHref(u.id)}
      module="fleet"
      invalidate={[fleetKey, operatorQueueKey]}
      canBlock={u.role === "TVDE_OPERATOR"}
    />
  );

  return (
    <div className="flex flex-col gap-5">
      <PageBanner title={title} subtitle={t("body")} />
      <ListToolbar
        search={search}
        onSearch={setSearch}
        placeholder={t("search")}
        onRefresh={refresh}
        refreshing={query.isFetching}
        hasFilters={filtering}
        onClear={clear}
        filters={
          <>
            {filterSelect(
              t("role"),
              role,
              setRole,
              FLEET_ROLES.map((r) => ({ value: r, label: t(`roles.${r}`) })),
            )}
            {filterSelect(
              t("status"),
              account,
              setAccount,
              ACCOUNT_STATUSES.map((s) => ({ value: s, label: tStatus(`userAccount.${s}`) })),
            )}
          </>
        }
      />
      <ListCard
        caption={
          query.data ? t("count", { shown: filtered.length, total: query.data.length }) : undefined
        }
        footer={rows.length > 0 ? paging.footer : null}
      >
        {query.isPending ? (
          <TableRowsSkeleton />
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={refresh} title={t("loadFailed")} />
        ) : rows.length === 0 ? (
          <EmptyState
            filtered={filtering}
            onClearFilters={clear}
            title={filtering ? t("noMatch") : t("empty")}
          />
        ) : (
          <>
            <div className="max-md:hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12 text-center">#</TableHead>
                    <TableHead>
                      <UserRound aria-hidden />
                      {t("col.name")}
                    </TableHead>
                    <TableHead>
                      <UserCog aria-hidden />
                      {t("col.role")}
                    </TableHead>
                    <TableHead>
                      <CircleCheck aria-hidden />
                      {t("col.account")}
                    </TableHead>
                    <TableHead>
                      <Building2 aria-hidden />
                      {t("col.company")}
                    </TableHead>
                    <TableHead className="text-right">
                      <Settings2 aria-hidden />
                      {tCommon("actions")}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((u, index) => (
                    <TableRow key={u.id}>
                      <TableCell className="text-center text-muted-foreground tabular-nums">
                        {paging.number(index)}
                      </TableCell>
                      <TableCell className="max-w-80">
                        <Name u={u} />
                      </TableCell>
                      <TableCell>{roleLabel(u)}</TableCell>
                      <TableCell>
                        <StatusBadge kind="userAccount" value={u.accountStatus} />
                      </TableCell>
                      <TableCell className="max-w-72">
                        <Company u={u} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Menu u={u} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="flex flex-col divide-y md:hidden">
              {rows.map((u, index) => (
                <li key={u.id} className="flex flex-col gap-2 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 gap-2">
                      <span className="text-sm text-muted-foreground tabular-nums">
                        {paging.number(index)}
                      </span>
                      <Name u={u} />
                    </div>
                    <div className="flex items-center gap-1">
                      <StatusBadge kind="userAccount" value={u.accountStatus} />
                      <Menu u={u} />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>{roleLabel(u)}</span>
                    {company(u) && <Company u={u} />}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </ListCard>
    </div>
  );
}
