"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  Building2,
  CalendarClock,
  CalendarPlus,
  Car,
  CircleCheck,
  Settings2,
  Tag,
  UserRound,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/badges/status-badge";
import { Pagination } from "@/components/data/pagination";
import { EmptyState, ErrorState, NoAccess } from "@/components/feedback/states";
import {
  ListCard,
  ListToolbar,
  RowMenu,
  TableRowsSkeleton,
  useMenuTitle,
} from "@/components/page/list-parts";
import { PageBanner } from "@/components/page/page-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { uuidOr } from "@/lib/api/association-types";
import { isVehicleStatus, nextVehicleEnd, VEHICLE_STATUSES } from "@/lib/api/review-types";
import { isServiceError } from "@/lib/service-error";
import { useFormat } from "@/lib/use-format";
import { useSettled } from "@/lib/use-settled";
import { cn } from "@/lib/utils";
import { type PlatformVehicle } from "@/services/people";
import { fleetHref } from "./fleet-data";
import { VEHICLES_PER_PAGE, vehiclesQuery } from "./queries";
import { useUrlFilter } from "./use-url-filter";

export const vehicleHref = (id: string) => `/vehicles/${encodeURIComponent(id)}` as const;
const ALL = "ALL";
const SIZES = [VEHICLES_PER_PAGE, 50, 100] as const;

/** "Pending review" etc. for API words with no label yet (vehicle class / type). */
export const humanize = (v: string) =>
  v ? v.charAt(0) + v.slice(1).toLowerCase().replaceAll("_", " ") : "";

/**
 * Every vehicle (module 6 plan VA1). Search, status and pages run at the API;
 * `?operatorId=` shows one fleet's. Deligo Food layout (design_plan.md X5).
 */
export function VehiclesLiveList() {
  const t = useTranslations("people.vehicles");
  const tCommon = useTranslations("common");
  const tData = useTranslations("data");
  const tStatus = useTranslations("status.vehicleStatus");
  const format = useFormat();
  const [typed, setTyped] = useState("");
  const search = useSettled(typed.trim());
  const [page, setPage] = useState(1);
  const [size, setSize] = useState<number>(SIZES[0]);
  const [picked, setStatus] = useUrlFilter("status", ALL, () => setPage(1));
  const status = isVehicleStatus(picked) ? picked : undefined;
  const [only, setOnly] = useUrlFilter("operatorId", "", () => setPage(1));
  const operatorId = uuidOr(only);

  const query = useQuery({
    ...vehiclesQuery({ search, status, operatorId, page, limit: size }),
    placeholderData: keepPreviousData,
  });
  const data = query.data;
  const now = query.dataUpdatedAt;
  const rows = data?.items ?? [];

  const filtering = !!typed || !!status || !!operatorId;
  const clear = () => {
    setTyped("");
    setStatus(ALL);
    setOnly("");
    setPage(1);
  };
  const title = useMenuTitle() ?? t("title");
  const number = (index: number) => (page - 1) * size + index + 1;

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
  const Fleet = ({ v }: { v: PlatformVehicle }) => {
    if (!v.fleet) return <span className="text-muted-foreground">{t("noOwner")}</span>;
    const name = v.fleet.name || v.fleet.id;
    return v.fleet.userId ? (
      <Link href={fleetHref(v.fleet.userId)} className="hover:text-primary hover:underline">
        {name}
      </Link>
    ) : (
      <span>{name}</span>
    );
  };
  const Driver = ({ v }: { v: PlatformVehicle }) =>
    !v.driver ? (
      <span className="text-muted-foreground">{t("noDriver")}</span>
    ) : v.driver.userId ? (
      <Link
        href={`/drivers/${encodeURIComponent(v.driver.userId)}`}
        className="hover:text-primary hover:underline"
      >
        {v.driver.name}
      </Link>
    ) : (
      <span>{v.driver.name}</span>
    );
  const NextEnd = ({ v }: { v: PlatformVehicle }) => {
    const next = nextVehicleEnd(v.until, now);
    if (!next) return <span className="text-muted-foreground">{t("noDate")}</span>;
    return (
      <div className="flex flex-col items-start gap-1">
        <span className="whitespace-nowrap">
          {t(`end.${next.what}`)}: {format.date(next.at)}
        </span>
        {next.state !== "ok" && (
          <Badge variant={next.state === "ended" ? "danger" : "warning"}>
            {t(`end.${next.state}`)}
          </Badge>
        )}
      </div>
    );
  };

  const Menu = ({ v }: { v: PlatformVehicle }) => (
    <RowMenu viewHref={vehicleHref(v.id)} label={tData("rowActions")} />
  );

  return (
    <div className="flex flex-col gap-5">
      <PageBanner title={title} subtitle={t("body")} />
      <ListToolbar
        search={typed}
        onSearch={(value) => {
          setTyped(value);
          setPage(1);
        }}
        placeholder={t("search")}
        onRefresh={() => void query.refetch()}
        refreshing={query.isFetching}
        hasFilters={filtering}
        onClear={clear}
        filters={
          <Select value={status ?? ALL} onValueChange={setStatus}>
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
      {operatorId && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>
            {rows[0]?.fleet?.name ? t("onlyFleet", { name: rows[0].fleet.name }) : t("onlyOne")}
          </span>
          <Button variant="outline" size="sm" onClick={() => setOnly("")}>
            <X aria-hidden />
            {t("showAll")}
          </Button>
        </div>
      )}
      <ListCard
        caption={data ? t("count", { total: data.total }) : undefined}
        footer={
          data && data.total > SIZES[0] ? (
            <Pagination
              page={page}
              pageSize={size}
              total={data.total}
              onPageChange={setPage}
              onPageSizeChange={(next) => {
                setSize(next);
                setPage(1);
              }}
              sizes={SIZES}
            />
          ) : null
        }
      >
        {query.isPending ? (
          <TableRowsSkeleton />
        ) : query.isError ? (
          isServiceError(query.error) && query.error.code === "FORBIDDEN" ? (
            <NoAccess />
          ) : (
            <ErrorState
              error={query.error}
              onRetry={() => void query.refetch()}
              title={t("loadFailed")}
            />
          )
        ) : rows.length === 0 ? (
          <EmptyState
            filtered={filtering}
            onClearFilters={clear}
            title={filtering ? t("noMatch") : t("empty")}
          />
        ) : (
          <div className={cn(query.isPlaceholderData && "opacity-60 transition-opacity")}>
            <div className="max-xl:hidden">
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
                      <Building2 aria-hidden />
                      {t("col.fleet")}
                    </TableHead>
                    <TableHead>
                      <UserRound aria-hidden />
                      {t("col.driver")}
                    </TableHead>
                    <TableHead>
                      <CalendarClock aria-hidden />
                      {t("col.nextEnd")}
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
                        {number(index)}
                      </TableCell>
                      <TableCell className="max-w-48 2xl:max-w-64">
                        <Name v={v} />
                      </TableCell>
                      <TableCell className="max-2xl:hidden">
                        <div>{humanize(v.vehicleClass)}</div>
                        <div className="text-xs text-muted-foreground">{v.type}</div>
                      </TableCell>
                      <TableCell>
                        <StatusBadge kind="vehicleStatus" value={v.status} />
                      </TableCell>
                      <TableCell className="max-w-36 truncate 2xl:max-w-48">
                        <Fleet v={v} />
                      </TableCell>
                      <TableCell className="max-w-40 truncate">
                        <Driver v={v} />
                      </TableCell>
                      <TableCell>
                        <NextEnd v={v} />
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
            <ul className="flex flex-col divide-y xl:hidden">
              {rows.map((v, index) => (
                <li key={v.id} className="flex flex-col gap-2 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 gap-2">
                      <span className="text-sm text-muted-foreground tabular-nums">
                        {number(index)}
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
                    <Fleet v={v} />
                    <Driver v={v} />
                    <NextEnd v={v} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </ListCard>
    </div>
  );
}
