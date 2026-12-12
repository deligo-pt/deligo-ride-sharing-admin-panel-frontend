"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, RefreshCw, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/badges/status-badge";
import { InlineAlert } from "@/components/feedback/inline-alert";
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
import { VEHICLE_STATUSES } from "@/lib/api/review-types";
import { useFormat } from "@/lib/use-format";
import { listVehicles, type PlatformVehicle } from "@/services/people";

export const vehiclesKey = ["people", "vehicles"] as const;
export const vehicleHref = (id: string) => `/vehicles/${encodeURIComponent(id)}` as const;
const PAGE_SIZE = 20;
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
 */
export function VehiclesLiveList() {
  const t = useTranslations("people.vehicles");
  const tStatus = useTranslations("status.vehicleStatus");
  const format = useFormat();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>(ALL);
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: vehiclesKey, queryFn: listVehicles });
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

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const filtering = !!search || status !== ALL;
  const clear = () => {
    setSearch("");
    setStatus(ALL);
    setPage(1);
  };

  const Name = ({ v }: { v: PlatformVehicle }) => (
    <div className="min-w-0">
      <Link href={vehicleHref(v.id)} className="block truncate font-medium hover:underline">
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
              onClick={() => void query.refetch()}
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
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={t("search")}
                aria-label={t("search")}
                className="pl-8"
              />
            </div>
            <Select
              value={status}
              onValueChange={(v) => {
                setStatus(v);
                setPage(1);
              }}
            >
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
              <div className="max-lg:hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("col.vehicle")}</TableHead>
                      <TableHead>{t("col.class")}</TableHead>
                      <TableHead>{t("col.status")}</TableHead>
                      <TableHead>{t("col.owner")}</TableHead>
                      <TableHead>{t("col.insurance")}</TableHead>
                      <TableHead>{t("col.registration")}</TableHead>
                      <TableHead>{t("col.added")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((v) => (
                      <TableRow key={v.id}>
                        <TableCell className="max-w-64">
                          <Name v={v} />
                        </TableCell>
                        <TableCell>
                          <div>{humanize(v.vehicleClass)}</div>
                          <div className="text-muted-foreground text-xs">{v.type}</div>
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
                        <TableCell className="whitespace-nowrap">
                          {v.createdAt ? format.date(v.createdAt) : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <ul className="flex flex-col gap-2 lg:hidden">
                {rows.map((v) => (
                  <li key={v.id} className="flex flex-col gap-2 rounded-lg border p-3">
                    <div className="flex items-start justify-between gap-2">
                      <Name v={v} />
                      <StatusBadge kind="vehicleStatus" value={v.status} />
                    </div>
                    <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
                      <span>{humanize(v.vehicleClass)}</span>
                      <Owner v={v} />
                      <span>
                        {t("col.insurance")}: {expiry(v.insuranceUntil)}
                      </span>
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
