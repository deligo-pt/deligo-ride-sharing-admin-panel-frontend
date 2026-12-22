"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  Building2,
  CalendarClock,
  Car,
  CircleCheck,
  Eye,
  TriangleAlert,
  UserRound,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";
import { Pagination } from "@/components/data/pagination";
import { EmptyState, ErrorState, NoAccess } from "@/components/feedback/states";
import { ListCard, ListToolbar, TableRowsSkeleton } from "@/components/page/list-parts";
import { PageBanner } from "@/components/page/page-banner";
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
import { fleetHref } from "@/features/people/fleet-data";
import { useUrlFilter } from "@/features/people/use-url-filter";
import { Link } from "@/i18n/navigation";
import { isServiceError } from "@/lib/service-error";
import { useFormat } from "@/lib/use-format";
import { useSettled } from "@/lib/use-settled";
import { cn } from "@/lib/utils";
import {
  ASSIGNMENT_STATUSES,
  isAssignmentStatus,
  isOpenAssignment,
  listAssignments,
  sinceOf,
  uuidOr,
  type Assignment,
} from "@/services/assignments";
import { AssignmentBadges, useProblemText } from "./assignment-parts";
import { assignmentHref, assignmentsKey } from "./queries";

const ALL = "ALL";
const SIZES = [20, 50, 100] as const;
const linkClass = "hover:text-primary hover:underline";

/**
 * Every fleet's driver–vehicle assignments (module 7 plan AA1), read only.
 * Search, status and pages run at the API; `?operatorId=`, `?driverProfileId=`,
 * `?vehicleId=` show one fleet's, driver's or vehicle's. Each row opens its page (AA2).
 */
export function AssignmentsList() {
  const t = useTranslations("assignments");
  const tNav = useTranslations("nav.items");
  const format = useFormat();
  const problemText = useProblemText();
  const [typed, setTyped] = useState("");
  const search = useSettled(typed.trim());
  const [page, setPage] = useState(1);
  const [size, setSize] = useState<number>(SIZES[0]);
  const [picked, setStatus] = useUrlFilter("status", ALL, () => setPage(1));
  const status = isAssignmentStatus(picked) ? picked : undefined;
  const [only, setOnly] = useQueryStates(
    { operatorId: parseAsString, driverProfileId: parseAsString, vehicleId: parseAsString },
    { history: "replace", scroll: false },
  );
  const operatorId = uuidOr(only.operatorId);
  const driverProfileId = uuidOr(only.driverProfileId);
  const vehicleId = uuidOr(only.vehicleId);
  const one = operatorId ? "fleet" : driverProfileId ? "driver" : vehicleId ? "vehicle" : null;

  const filter = { search, status, operatorId, driverProfileId, vehicleId, page, limit: size };
  const query = useQuery({
    queryKey: [...assignmentsKey, "list", filter],
    queryFn: () => listAssignments(filter),
    placeholderData: keepPreviousData,
  });
  const data = query.data;
  const rows = data?.items ?? [];

  const filtering = !!typed || !!status || !!one;
  const showAll = () => {
    void setOnly({ operatorId: null, driverProfileId: null, vehicleId: null });
    setPage(1);
  };
  const clear = () => {
    setTyped("");
    setStatus(ALL);
    showAll();
  };

  const Driver = ({ a }: { a: Assignment }) => {
    const name = a.driver.name || a.driver.email || "—";
    return (
      <div className="min-w-0">
        {a.driver.userId ? (
          <Link
            href={`/drivers/${encodeURIComponent(a.driver.userId)}`}
            className={cn("block truncate font-medium", linkClass)}
          >
            {name}
          </Link>
        ) : (
          <span className="block truncate font-medium">{name}</span>
        )}
        {a.driver.email && a.driver.email !== name && (
          <div className="truncate text-xs text-muted-foreground">{a.driver.email}</div>
        )}
      </div>
    );
  };
  const Vehicle = ({ a }: { a: Assignment }) => {
    const name = [a.vehicle.make, a.vehicle.model].filter(Boolean).join(" ") || a.vehicle.plate;
    return (
      <div className="min-w-0">
        {a.vehicle.id ? (
          <Link
            href={`/vehicles/${encodeURIComponent(a.vehicle.id)}`}
            className={cn("block truncate", linkClass)}
          >
            {name || "—"}
          </Link>
        ) : (
          <span className="block truncate">{name || "—"}</span>
        )}
        <div className="truncate font-mono text-xs text-muted-foreground">
          {[a.vehicle.plate, a.vehicle.year].filter(Boolean).join(" · ")}
        </div>
      </div>
    );
  };
  const Fleet = ({ a }: { a: Assignment }) =>
    a.fleet.userId ? (
      <Link href={fleetHref(a.fleet.userId)} className={cn("block truncate", linkClass)}>
        {a.fleet.name || a.fleet.id}
      </Link>
    ) : (
      <span className="block truncate">{a.fleet.name || a.fleet.id || "—"}</span>
    );
  /** The first reason in words; how many more. */
  const Problem = ({ a }: { a: Assignment }) => {
    const list = a.problems.length ? a.problems : a.warnings;
    const first = list[0];
    if (!first) return <span className="text-muted-foreground">—</span>;
    return (
      <span className={cn("text-xs", a.problems.length ? "text-destructive" : "text-warning")}>
        {problemText(first)}
        {list.length > 1 && ` ${t("more", { n: list.length - 1 })}`}
      </span>
    );
  };
  const View = ({ a }: { a: Assignment }) => (
    <Button asChild size="sm" variant="outline">
      <Link
        href={assignmentHref(a.id)}
        aria-label={t("viewOf", { name: a.driver.name || a.driver.email })}
      >
        <Eye aria-hidden />
        {t("view")}
      </Link>
    </Button>
  );
  const Since = ({ a }: { a: Assignment }) => {
    const at = sinceOf(a);
    const key =
      a.status === "SUSPENDED" ? "suspended" : isOpenAssignment(a.status) ? "assigned" : "ended";
    return at ? (
      <div className="whitespace-nowrap">
        <div>{format.date(at)}</div>
        <div className="text-xs text-muted-foreground">{t(`since.${key}`)}</div>
      </div>
    ) : (
      <span className="text-muted-foreground">—</span>
    );
  };

  return (
    <div className="flex flex-col gap-5">
      <PageBanner title={tNav("vehicleAssignments")} subtitle={t("body")} />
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
            <SelectTrigger className="w-full sm:w-56" aria-label={t("filter")}>
              <span className="text-muted-foreground">{t("filter")}:</span>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("all")}</SelectItem>
              {ASSIGNMENT_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {t(`status.${s}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />
      {one && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>
            {one === "fleet" && rows[0]?.fleet.name
              ? t("onlyFleetNamed", { name: rows[0].fleet.name })
              : one === "driver" && rows[0]?.driver.name
                ? t("onlyDriverNamed", { name: rows[0].driver.name })
                : one === "vehicle" && rows[0]?.vehicle.plate
                  ? t("onlyVehicleNamed", { plate: rows[0].vehicle.plate })
                  : t(`only.${one}`)}
          </span>
          <Button variant="outline" size="sm" onClick={showAll}>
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
            title={t(filtering ? "noMatch" : "empty")}
            description={filtering ? undefined : t("emptyBody")}
          />
        ) : (
          <div className={cn(query.isPlaceholderData && "opacity-60 transition-opacity")}>
            <div className="max-xl:hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12 text-center">#</TableHead>
                    <TableHead>
                      <UserRound aria-hidden />
                      {t("col.driver")}
                    </TableHead>
                    <TableHead>
                      <Car aria-hidden />
                      {t("col.vehicle")}
                    </TableHead>
                    <TableHead>
                      <Building2 aria-hidden />
                      {t("col.fleet")}
                    </TableHead>
                    <TableHead>
                      <CircleCheck aria-hidden />
                      {t("col.status")}
                    </TableHead>
                    <TableHead>
                      <TriangleAlert aria-hidden />
                      {t("col.problem")}
                    </TableHead>
                    <TableHead>
                      <CalendarClock aria-hidden />
                      {t("col.since")}
                    </TableHead>
                    <TableHead>
                      <span className="sr-only">{t("view")}</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((a, index) => (
                    <TableRow key={a.id}>
                      <TableCell className="text-center text-muted-foreground tabular-nums">
                        {(page - 1) * size + index + 1}
                      </TableCell>
                      <TableCell className="max-w-52">
                        <Driver a={a} />
                      </TableCell>
                      <TableCell className="max-w-48">
                        <Vehicle a={a} />
                      </TableCell>
                      <TableCell className="max-w-44">
                        <Fleet a={a} />
                      </TableCell>
                      <TableCell>
                        <AssignmentBadges a={a} />
                      </TableCell>
                      <TableCell className="max-w-56 whitespace-normal">
                        <Problem a={a} />
                      </TableCell>
                      <TableCell>
                        <Since a={a} />
                      </TableCell>
                      <TableCell className="text-right">
                        <View a={a} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="flex flex-col divide-y xl:hidden">
              {rows.map((a) => (
                <li key={a.id} className="flex flex-col gap-2 px-2 py-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <Driver a={a} />
                    <AssignmentBadges a={a} />
                  </div>
                  <Vehicle a={a} />
                  <div className="text-xs text-muted-foreground">
                    <Fleet a={a} />
                  </div>
                  {(a.problems.length > 0 || a.warnings.length > 0) && <Problem a={a} />}
                  <span className="text-xs text-muted-foreground">
                    {(() => {
                      const at = sinceOf(a);
                      const key =
                        a.status === "SUSPENDED"
                          ? "suspended"
                          : isOpenAssignment(a.status)
                            ? "assigned"
                            : "ended";
                      return at ? `${t(`since.${key}`)} ${format.date(at)}` : null;
                    })()}
                  </span>
                  <div>
                    <View a={a} />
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
