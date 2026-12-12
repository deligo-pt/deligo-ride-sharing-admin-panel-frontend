"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, RefreshCw, Search, Star, X } from "lucide-react";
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
import { useRegistrationIndex } from "@/features/reviews/pending-documents-card";
import { registrationHref } from "@/features/reviews/registration-queue-card";
import { ACCOUNT_STATUSES, KYC_STATUSES } from "@/lib/api/review-types";
import { listAllUsers, type PlatformUser } from "@/services/people";

export const driversKey = ["people", "drivers"] as const;
const PAGE_SIZE = 20;
const ALL = "ALL";

/**
 * Every driver account from `GET /users?role=DRIVER` (admin_plan.md R10).
 * The API has no search, so all drivers load once and search / filters run
 * here. Only fields the API sends are shown.
 */
export function DriversLiveList() {
  const t = useTranslations("people.drivers");
  const tStatus = useTranslations("status");
  const [search, setSearch] = useState("");
  const [account, setAccount] = useState<string>(ALL);
  const [kyc, setKyc] = useState<string>(ALL);
  const [online, setOnline] = useState<string>(ALL);
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: driversKey, queryFn: () => listAllUsers("DRIVER") });
  const registrations = useRegistrationIndex();

  const filtered = useMemo(() => {
    const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (query.data ?? []).filter((u) => {
      if (account !== ALL && u.accountStatus !== account) return false;
      if (kyc !== ALL && u.driver?.kycStatus !== kyc) return false;
      if (online !== ALL && String(!!u.driver?.online) !== online) return false;
      if (!words.length) return true;
      const hay = [
        u.name,
        u.email,
        u.phone,
        u.driver?.licenceNumber,
        u.driver?.vehicle?.plate,
        u.driver?.vehicle?.brand,
        u.driver?.vehicle?.model,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [query.data, search, account, kyc, online]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const filtering = !!search || account !== ALL || kyc !== ALL || online !== ALL;
  const reset = (apply: () => void) => {
    apply();
    setPage(1);
  };
  const clear = () =>
    reset(() => {
      setSearch("");
      setAccount(ALL);
      setKyc(ALL);
      setOnline(ALL);
    });

  const filterSelect = (
    label: string,
    value: string,
    set: (v: string) => void,
    options: { value: string; label: string }[],
  ) => (
    <Select value={value} onValueChange={(v) => reset(() => set(v))}>
      <SelectTrigger className="w-full sm:w-44" aria-label={label}>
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

  const Registration = ({ u }: { u: PlatformUser }) => {
    const reg = u.driver && registrations.data?.get(u.driver.profileId);
    if (registrations.isPending) return <Skeleton className="h-5 w-20" />;
    return reg ? (
      <Link
        href={registrationHref(reg.id)}
        className="inline-flex items-center gap-1.5 hover:underline"
      >
        <StatusBadge kind="registration" value={reg.status} />
      </Link>
    ) : (
      <span className="text-muted-foreground text-xs">{t("noRegistration")}</span>
    );
  };
  const Vehicle = ({ u }: { u: PlatformUser }) => {
    const v = u.driver?.vehicle;
    return v ? (
      <div className="min-w-0">
        <div className="truncate">{[v.brand, v.model].filter(Boolean).join(" ")}</div>
        <div className="text-muted-foreground font-mono text-xs">{v.plate}</div>
      </div>
    ) : (
      <span className="text-muted-foreground">{t("noVehicle")}</span>
    );
  };
  const Rating = ({ u }: { u: PlatformUser }) =>
    u.driver?.rating != null ? (
      <span className="inline-flex items-center gap-1 tabular-nums">
        <Star aria-hidden className="size-3.5 fill-current text-amber-500" />
        {u.driver.rating.toFixed(1)}
      </span>
    ) : (
      <span className="text-muted-foreground">{t("noRating")}</span>
    );
  const Online = ({ u }: { u: PlatformUser }) => (
    <Badge variant={u.driver?.online ? "success" : "neutral"} className="text-micro h-5">
      {t(u.driver?.online ? "onlineYes" : "onlineNo")}
    </Badge>
  );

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
              onClick={() => void Promise.all([query.refetch(), registrations.refetch()])}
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
              t("status"),
              account,
              setAccount,
              ACCOUNT_STATUSES.map((s) => ({ value: s, label: tStatus(`userAccount.${s}`) })),
            )}
            {filterSelect(
              t("kyc"),
              kyc,
              setKyc,
              KYC_STATUSES.map((s) => ({ value: s, label: tStatus(`kyc.${s}`) })),
            )}
            {filterSelect(t("online"), online, setOnline, [
              { value: "true", label: t("onlineYes") },
              { value: "false", label: t("onlineNo") },
            ])}
            {filtering && (
              <Button variant="ghost" size="sm" onClick={clear}>
                <X aria-hidden />
                {t("clear")}
              </Button>
            )}
          </div>

          {query.isPending ? (
            <div className="flex flex-col gap-2" aria-busy>
              {Array.from({ length: 6 }, (_, i) => (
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
              <div className="max-lg:hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("col.driver")}</TableHead>
                      <TableHead>{t("col.account")}</TableHead>
                      <TableHead>{t("col.kyc")}</TableHead>
                      <TableHead>{t("col.registration")}</TableHead>
                      <TableHead>{t("col.online")}</TableHead>
                      <TableHead>{t("col.rating")}</TableHead>
                      <TableHead className="text-right">{t("col.rides")}</TableHead>
                      <TableHead>{t("col.vehicle")}</TableHead>
                      <TableHead>{t("col.licence")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell className="max-w-64">
                          <Link
                            href={`/drivers/${encodeURIComponent(u.id)}`}
                            className="block truncate font-medium hover:underline"
                          >
                            {u.name}
                          </Link>
                          <div className="text-muted-foreground truncate text-xs">
                            {[u.name !== u.email && u.email, u.name !== u.phone && u.phone]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        </TableCell>
                        <TableCell>
                          <StatusBadge kind="userAccount" value={u.accountStatus} />
                        </TableCell>
                        <TableCell>
                          {u.driver ? <StatusBadge kind="kyc" value={u.driver.kycStatus} /> : "—"}
                        </TableCell>
                        <TableCell>
                          <Registration u={u} />
                        </TableCell>
                        <TableCell>
                          <Online u={u} />
                        </TableCell>
                        <TableCell>
                          <Rating u={u} />
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {u.driver?.rides ?? 0}
                        </TableCell>
                        <TableCell className="max-w-48">
                          <Vehicle u={u} />
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {u.driver?.licenceNumber ?? t("noLicence")}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <ul className="flex flex-col gap-2 lg:hidden">
                {rows.map((u) => (
                  <li key={u.id} className="flex flex-col gap-2 rounded-lg border p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/drivers/${encodeURIComponent(u.id)}`}
                          className="block truncate font-medium hover:underline"
                        >
                          {u.name}
                        </Link>
                        {u.name !== u.email && (
                          <div className="text-muted-foreground truncate text-xs">{u.email}</div>
                        )}
                      </div>
                      <Online u={u} />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge kind="userAccount" value={u.accountStatus} />
                      {u.driver && <StatusBadge kind="kyc" value={u.driver.kycStatus} />}
                      <Registration u={u} />
                    </div>
                    <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                      <Rating u={u} />
                      <span>
                        {t("col.rides")}: {u.driver?.rides ?? 0}
                      </span>
                      <Vehicle u={u} />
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
