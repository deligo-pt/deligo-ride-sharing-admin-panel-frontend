"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CircleCheck, MapPin, Route, Settings2, Star, UserRound } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Link } from "@/i18n/navigation";
import { type PlatformUser } from "@/services/people";
import { accountOptions } from "./account-options";
import { PersonRowMenu } from "./person-row-menu";
import { customersKey, customersQuery } from "./queries";
import { useUrlFilter } from "./use-url-filter";

export const customerHref = (id: string) => `/customers/${encodeURIComponent(id)}` as const;

const ALL = "ALL";

/**
 * Every customer from `GET /users?role=CUSTOMER` (admin_plan.md R12). No
 * search on the API, so all load once and search / filter run here.
 * Deligo Food layout (design_plan.md X5): banner, toolbar, numbered table, ⋮ menu.
 */
export function CustomersLiveList() {
  const t = useTranslations("people.customers");
  const tCommon = useTranslations("common");
  const tStatus = useTranslations("status");
  const [search, setSearch] = useState("");
  const [account, setAccount] = useUrlFilter("account", ALL, () => undefined);
  const query = useQuery(customersQuery);

  const filtered = useMemo(() => {
    const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (query.data ?? []).filter((u) => {
      if (account !== ALL && u.accountStatus !== account) return false;
      const hay = [u.name, u.email, u.phone, u.customer?.homeAddress]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [query.data, search, account]);

  const filtering = !!search || account !== ALL;
  const paging = useClientPaging(filtered.length, `${search}|${account}`);
  const rows = paging.pageOf(filtered);
  const clear = () => {
    setSearch("");
    setAccount(ALL);
  };
  const title = useMenuTitle() ?? t("title");

  const Name = ({ u }: { u: PlatformUser }) => (
    <div className="min-w-0">
      <Link
        href={customerHref(u.id)}
        className="block truncate font-medium hover:text-primary hover:underline"
      >
        {u.name}
      </Link>
      <div className="truncate text-xs text-muted-foreground">
        {[u.name !== u.email && u.email, u.name !== u.phone && u.phone].filter(Boolean).join(" · ")}
      </div>
    </div>
  );
  const Rating = ({ u }: { u: PlatformUser }) =>
    u.customer?.rating != null ? (
      <span className="inline-flex items-center gap-1 tabular-nums">
        <Star aria-hidden className="size-3.5 fill-current text-amber-500" />
        {u.customer.rating.toFixed(1)}
      </span>
    ) : (
      <span className="text-muted-foreground">{t("noRating")}</span>
    );
  const Menu = ({ u }: { u: PlatformUser }) => (
    <PersonRowMenu
      userId={u.id}
      name={u.name}
      role={u.role}
      accountStatus={u.accountStatus}
      viewHref={customerHref(u.id)}
      module="customers"
      invalidate={[customersKey]}
      canBlock={false}
    />
  );

  return (
    <div className="flex flex-col gap-5">
      <PageBanner title={title} subtitle={t("body")} />
      <ListToolbar
        search={search}
        onSearch={setSearch}
        placeholder={t("search")}
        onRefresh={() => void query.refetch()}
        refreshing={query.isFetching}
        hasFilters={filtering}
        onClear={clear}
        filters={
          <Select value={account} onValueChange={setAccount}>
            <SelectTrigger className="w-full sm:w-52" aria-label={t("status")}>
              <span className="text-muted-foreground">{t("status")}:</span>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("any")}</SelectItem>
              {accountOptions(query.data, (s) => tStatus(`userAccount.${s}`)).map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
          <ErrorState
            error={query.error}
            onRetry={() => void query.refetch()}
            title={t("loadFailed")}
          />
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
                      {t("col.customer")}
                    </TableHead>
                    <TableHead>
                      <CircleCheck aria-hidden />
                      {t("col.account")}
                    </TableHead>
                    <TableHead>
                      <Star aria-hidden />
                      {t("col.rating")}
                    </TableHead>
                    <TableHead className="text-right">
                      <Route aria-hidden />
                      {t("col.rides")}
                    </TableHead>
                    <TableHead>
                      <MapPin aria-hidden />
                      {t("col.address")}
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
                      <TableCell className="max-w-72">
                        <Name u={u} />
                      </TableCell>
                      <TableCell>
                        <StatusBadge kind="userAccount" value={u.accountStatus} />
                      </TableCell>
                      <TableCell>
                        <Rating u={u} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {u.customer?.rides ?? 0}
                      </TableCell>
                      <TableCell className="max-w-72 truncate">
                        {u.customer?.homeAddress ?? (
                          <span className="text-muted-foreground">{t("noAddress")}</span>
                        )}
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
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <Rating u={u} />
                    <span>
                      {t("col.rides")}: {u.customer?.rides ?? 0}
                    </span>
                    {u.customer?.homeAddress && <span>{u.customer.homeAddress}</span>}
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
