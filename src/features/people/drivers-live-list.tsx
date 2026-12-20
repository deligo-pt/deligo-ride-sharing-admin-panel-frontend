"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Car,
  CircleCheck,
  ClipboardList,
  Radio,
  Settings2,
  ShieldCheck,
  Star,
  UserRound,
} from "lucide-react";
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
import { Link } from "@/i18n/navigation";
import { useRegistrationIndex } from "@/features/reviews/pending-documents-card";
import { registrationHref } from "@/features/reviews/registration-queue-card";
import { KYC_STATUSES } from "@/lib/api/review-types";
import { accountOptions } from "./account-options";
import { type PlatformUser } from "@/services/people";
import { PersonRowMenu } from "./person-row-menu";
import { driversKey, driversQuery } from "./queries";
import { useUrlFilter } from "./use-url-filter";

const driverHref = (id: string) => `/drivers/${encodeURIComponent(id)}` as const;
const ALL = "ALL";

/**
 * Every driver account from `GET /users?role=DRIVER` (admin_plan.md R10).
 * The API has no search, so all drivers load once and search / filters run
 * here. Only fields the API sends are shown.
 */
export function DriversLiveList() {
  const t = useTranslations("people.drivers");
  const tCommon = useTranslations("common");
  const tStatus = useTranslations("status");
  const [search, setSearch] = useState("");
  const [kyc, setKyc] = useState<string>(ALL);
  const [online, setOnline] = useState<string>(ALL);
  const [account, setAccount] = useUrlFilter("account", ALL, () => undefined);
  const query = useQuery(driversQuery);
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

  const filtering = !!search || account !== ALL || kyc !== ALL || online !== ALL;
  const paging = useClientPaging(filtered.length, `${search}|${account}|${kyc}|${online}`);
  const rows = paging.pageOf(filtered);
  const reset = (apply: () => void) => apply();
  const clear = () => {
    setSearch("");
    setAccount(ALL);
    setKyc(ALL);
    setOnline(ALL);
  };
  const refresh = () => void Promise.all([query.refetch(), registrations.refetch()]);
  const title = useMenuTitle() ?? t("title");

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
              t("status"),
              account,
              setAccount,
              accountOptions(query.data, (s) => tStatus(`userAccount.${s}`)),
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
            <div className="max-lg:hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12 text-center">#</TableHead>
                    <TableHead>
                      <UserRound aria-hidden />
                      {t("col.driver")}
                    </TableHead>
                    <TableHead>
                      <CircleCheck aria-hidden />
                      {t("col.account")}
                    </TableHead>
                    <TableHead>
                      <ShieldCheck aria-hidden />
                      {t("col.kyc")}
                    </TableHead>
                    <TableHead>
                      <ClipboardList aria-hidden />
                      {t("col.registration")}
                    </TableHead>
                    <TableHead>
                      <Radio aria-hidden />
                      {t("col.online")}
                    </TableHead>
                    {/* Rating and rides: wide screens only (the phone card and detail page have them). */}
                    <TableHead className="max-2xl:hidden">
                      <Star aria-hidden />
                      {t("col.rating")}
                    </TableHead>
                    <TableHead className="text-right max-2xl:hidden">{t("col.rides")}</TableHead>
                    <TableHead>
                      <Car aria-hidden />
                      {t("col.vehicle")}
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
                      <TableCell className="max-w-64">
                        <Link
                          href={driverHref(u.id)}
                          className="block truncate font-medium hover:text-primary hover:underline"
                        >
                          {u.name}
                        </Link>
                        <div className="truncate text-xs text-muted-foreground">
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
                      <TableCell className="max-2xl:hidden">
                        <Rating u={u} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums max-2xl:hidden">
                        {u.driver?.rides ?? 0}
                      </TableCell>
                      <TableCell className="max-w-48">
                        <Vehicle u={u} />
                      </TableCell>
                      <TableCell className="text-right">
                        <PersonRowMenu
                          userId={u.id}
                          name={u.name}
                          role={u.role}
                          accountStatus={u.accountStatus}
                          viewHref={driverHref(u.id)}
                          module="drivers"
                          invalidate={[driversKey]}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="flex flex-col divide-y lg:hidden">
              {rows.map((u, index) => (
                <li key={u.id} className="flex flex-col gap-2 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 gap-2">
                      <span className="text-sm text-muted-foreground tabular-nums">
                        {paging.number(index)}
                      </span>
                      <div className="min-w-0">
                        <Link
                          href={driverHref(u.id)}
                          className="block truncate font-medium hover:underline"
                        >
                          {u.name}
                        </Link>
                        {u.name !== u.email && (
                          <div className="truncate text-xs text-muted-foreground">{u.email}</div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Online u={u} />
                      <PersonRowMenu
                        userId={u.id}
                        name={u.name}
                        role={u.role}
                        accountStatus={u.accountStatus}
                        viewHref={driverHref(u.id)}
                        module="drivers"
                        invalidate={[driversKey]}
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge kind="userAccount" value={u.accountStatus} />
                    {u.driver && <StatusBadge kind="kyc" value={u.driver.kycStatus} />}
                    <Registration u={u} />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <Rating u={u} />
                    <span>
                      {t("col.rides")}: {u.driver?.rides ?? 0}
                    </span>
                    <Vehicle u={u} />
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
