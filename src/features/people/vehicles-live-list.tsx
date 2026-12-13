"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarPlus,
  Car,
  CircleCheck,
  FileBadge,
  Settings2,
  ShieldCheck,
  Tag,
  UserRound,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/badges/status-badge";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import {
  ListCard,
  ListToolbar,
  RowMenu,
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
import { VEHICLE_STATUSES } from "@/lib/api/review-types";
import { useFormat } from "@/lib/use-format";
import { type PlatformVehicle } from "@/services/people";
import { vehiclesQuery } from "./queries";
import { useUrlFilter } from "./use-url-filter";

export const vehicleHref = (id: string) => `/vehicles/${encodeURIComponent(id)}` as const;
const ALL = "ALL";

/** "Pending review" etc. for API words with no label yet (vehicle class / type). */
export const humanize = (v: string) =>
  v ? v.charAt(0) + v.slice(1).toLowerCase().replaceAll("_", " ") : "";

/** An expiry date, red with "Expired" once past. `now` = when the data loaded (pure render). */
export function ExpiryText({
  date,
  now,
  noDate,
  expired,
}: {
  date: string | null;
  now: number;
  noDate: string;
  expired: string;
}) {
  const format = useFormat();
  if (!date) return <span className="text-muted-foreground">{noDate}</span>;
  const past = new Date(date).getTime() < now;
  return (
    <span className={past ? "text-destructive" : undefined}>
      {format.date(date)}
      {past && ` · ${expired}`}
    </span>
  );
}

/**
 * Every vehicle from `GET /vehicles` (admin_plan.md R14). The API ignores
 * `search` and sends all vehicles at once, so search / filter run here.
 * Deligo Food layout (design_plan.md X5).
 */
export function VehiclesLiveList() {
  const t = useTranslations("people.vehicles");
  const tCommon = useTranslations("common");
  const tData = useTranslations("data");
  const tStatus = useTranslations("status.vehicleStatus");
  const format = useFormat();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useUrlFilter("status", ALL, () => undefined);
  const query = useQuery(vehiclesQuery);
  const now = query.dataUpdatedAt;

  const filtered = useMemo(() => {
    const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (query.data ?? []).filter((v) => {
      if (status !== ALL && v.status !== status) return false;
      const hay = [v.plate, v.brand, v.model, v.color, v.driver?.name, v.driver?.email]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [query.data, search, status]);

  const filtering = !!search || status !== ALL;
  const paging = useClientPaging(filtered.length, `${search}|${status}`);
  const rows = paging.pageOf(filtered);
  const clear = () => {
    setSearch("");
    setStatus(ALL);
  };
  const title = useMenuTitle() ?? t("title");

  const Name = ({ v }: { v: PlatformVehicle }) => (
    <div className="min-w-0">
      <Link
        href={vehicleHref(v.id)}
        className="block truncate font-medium hover:text-primary hover:underline"
      >
        {[v.brand, v.model, v.year].filter(Boolean).join(" ") || v.plate}
      </Link>
      <div className="text-muted-foreground font-mono text-xs">{v.plate}</div>
    </div>
  );
  const Owner = ({ v }: { v: PlatformVehicle }) =>
    v.driver ? (
      <Link href={`/drivers/${encodeURIComponent(v.driver.userId)}`} className="hover:underline">
        {v.driver.name}
      </Link>
    ) : v.operatorId ? (
      <span>{t("operator")}</span>
    ) : (
      <span className="text-muted-foreground">{t("noOwner")}</span>
    );
  const expiry = (date: string | null) => (
    <ExpiryText date={date} now={now} noDate={t("noDate")} expired={t("expired")} />
  );

  const Menu = ({ v }: { v: PlatformVehicle }) => (
    <RowMenu viewHref={vehicleHref(v.id)} label={tData("rowActions")} />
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
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-full sm:w-56" aria-label={t("status")}>
              <span className="text-muted-foreground">{t("status")}:</span>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("any")}</SelectItem>
              {VEHICLE_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {tStatus(s)}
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
            <div className="max-lg:hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12 text-center">#</TableHead>
                    <TableHead>
                      <Car aria-hidden />
                      {t("col.vehicle")}
                    </TableHead>
                    {/* Class and "added": wide screens only (on the detail page too). */}
                    <TableHead className="max-2xl:hidden">
                      <Tag aria-hidden />
                      {t("col.class")}
                    </TableHead>
                    <TableHead>
                      <CircleCheck aria-hidden />
                      {t("col.status")}
                    </TableHead>
                    <TableHead>
                      <UserRound aria-hidden />
                      {t("col.owner")}
                    </TableHead>
                    <TableHead>
                      <ShieldCheck aria-hidden />
                      {t("col.insurance")}
                    </TableHead>
                    <TableHead>
                      <FileBadge aria-hidden />
                      {t("col.registration")}
                    </TableHead>
                    <TableHead className="max-2xl:hidden">
                      <CalendarPlus aria-hidden />
                      {t("col.added")}
                    </TableHead>
                    <TableHead className="text-right">
                      <Settings2 aria-hidden />
                      {tCommon("actions")}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((v, index) => (
                    <TableRow key={v.id}>
                      <TableCell className="text-center text-muted-foreground tabular-nums">
                        {paging.number(index)}
                      </TableCell>
                      <TableCell className="max-w-64">
                        <Name v={v} />
                      </TableCell>
                      <TableCell className="max-2xl:hidden">
                        <div>{humanize(v.vehicleClass)}</div>
                        <div className="text-xs text-muted-foreground">{v.type}</div>
                      </TableCell>
                      <TableCell>
                        <StatusBadge kind="vehicleStatus" value={v.status} />
                      </TableCell>
                      <TableCell className="max-w-56 truncate">
                        <Owner v={v} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {expiry(v.insuranceUntil)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {expiry(v.registrationUntil)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap max-2xl:hidden">
                        {v.createdAt ? format.date(v.createdAt) : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Menu v={v} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="flex flex-col divide-y lg:hidden">
              {rows.map((v, index) => (
                <li key={v.id} className="flex flex-col gap-2 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 gap-2">
                      <span className="text-sm text-muted-foreground tabular-nums">
                        {paging.number(index)}
                      </span>
                      <Name v={v} />
                    </div>
                    <div className="flex items-center gap-1">
                      <StatusBadge kind="vehicleStatus" value={v.status} />
                      <Menu v={v} />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>{humanize(v.vehicleClass)}</span>
                    <Owner v={v} />
                    <span>
                      {t("col.insurance")}: {expiry(v.insuranceUntil)}
                    </span>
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
