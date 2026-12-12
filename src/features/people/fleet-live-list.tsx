"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, RefreshCw, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/badges/status-badge";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
import { Link } from "@/i18n/navigation";
import { ACCOUNT_STATUSES } from "@/lib/api/review-types";
import type { PlatformUser } from "@/services/people";
import { FLEET_ROLES, fleetHref, useFleetAccounts, useWaitingOperators } from "./fleet-data";

const PAGE_SIZE = 20;
const ALL = "ALL";

/** Fleet accounts from the real API (admin_plan.md R13); search / filters run here. */
export function FleetLiveList() {
  const t = useTranslations("people.fleet");
  const tStatus = useTranslations("status");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<string>(ALL);
  const [account, setAccount] = useState<string>(ALL);
  const [page, setPage] = useState(1);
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

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const filtering = !!search || role !== ALL || account !== ALL;
  const reset = (apply: () => void) => {
    apply();
    setPage(1);
  };
  const clear = () =>
    reset(() => {
      setSearch("");
      setRole(ALL);
      setAccount(ALL);
    });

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
      <Link href={fleetHref(u.id)} className="block truncate font-medium hover:underline">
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

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-page-title">{t("title")}</h1>
        <p className="text-muted-foreground">{t("body")}</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-muted-foreground text-sm font-normal">
            {query.data ? t("count", { shown: filtered.length, total: query.data.length }) : " "}
          </CardTitle>
          <CardAction>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("refresh")}
              onClick={() => void Promise.all([query.refetch(), waiting.refetch()])}
              disabled={query.isFetching}
            >
              <RefreshCw aria-hidden className={query.isFetching ? "animate-spin" : undefined} />
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative sm:w-80">
              <Search
                aria-hidden
                className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
              />
              <Input
                value={search}
                onChange={(e) => reset(() => setSearch(e.target.value))}
                placeholder={t("search")}
                aria-label={t("search")}
                className="pl-8"
              />
            </div>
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
            {filtering && (
              <Button variant="ghost" size="sm" onClick={clear}>
                <X aria-hidden />
                {t("clear")}
              </Button>
            )}
          </div>

          {query.isPending ? (
            <div className="flex flex-col gap-2" aria-busy>
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : query.isError ? (
            <InlineAlert tone="danger">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>{t("loadFailed")}</span>
                <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
                  {t("retry")}
                </Button>
              </div>
            </InlineAlert>
          ) : rows.length === 0 ? (
            <div className="text-muted-foreground flex flex-col items-center gap-2 py-10 text-sm">
              {filtering ? t("noMatch") : t("empty")}
              {filtering && (
                <Button variant="outline" size="sm" onClick={clear}>
                  {t("clear")}
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="max-md:hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("col.name")}</TableHead>
                      <TableHead>{t("col.role")}</TableHead>
                      <TableHead>{t("col.account")}</TableHead>
                      <TableHead>{t("col.company")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((u) => (
                      <TableRow key={u.id}>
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
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <ul className="flex flex-col gap-2 md:hidden">
                {rows.map((u) => (
                  <li key={u.id} className="flex flex-col gap-2 rounded-lg border p-3">
                    <div className="flex items-start justify-between gap-2">
                      <Name u={u} />
                      <StatusBadge kind="userAccount" value={u.accountStatus} />
                    </div>
                    <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                      <span>{roleLabel(u)}</span>
                      {company(u) && <Company u={u} />}
                    </div>
                  </li>
                ))}
              </ul>
              {pages > 1 && (
                <div className="flex items-center justify-end gap-2 text-sm">
                  <span className="text-muted-foreground">
                    {t("page", { page: current, pages })}
                  </span>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={t("prev")}
                    disabled={current <= 1}
                    onClick={() => setPage(current - 1)}
                  >
                    <ChevronLeft aria-hidden />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={t("next")}
                    disabled={current >= pages}
                    onClick={() => setPage(current + 1)}
                  >
                    <ChevronRight aria-hidden />
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
