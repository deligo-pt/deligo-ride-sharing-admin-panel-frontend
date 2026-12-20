"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Building2, CircleCheck, Clock, Eye, FileText, UserRound, X } from "lucide-react";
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
  ASSOCIATION_STATUSES,
  isAssociationStatus,
  listAssociations,
  uuidOr,
  type Association,
} from "@/services/associations";
import { AssociationBadge, FleetBlockedBadge, useContractStatus } from "./association-parts";
import { associationHref, associationsKey } from "./queries";

const ALL = "ALL";
const SIZES = [20, 50, 100] as const;
/** `PENDING` is on old rows only: shown when it turns up, not offered as a filter. */
const FILTERS = ASSOCIATION_STATUSES.filter((s) => s !== "PENDING");

/**
 * Every driver–fleet link (module 5 plan OA1). Search, filters and pages run
 * at the API. `?operatorId=` / `?driverProfileId=` show one fleet's or one
 * driver's links.
 */
export function AssociationsList() {
  const t = useTranslations("associations");
  const tNav = useTranslations("nav.items");
  const format = useFormat();
  const contractStatus = useContractStatus();
  const [typed, setTyped] = useState("");
  const search = useSettled(typed.trim());
  const [page, setPage] = useState(1);
  const [size, setSize] = useState<number>(SIZES[0]);
  const [picked, setStatus] = useUrlFilter("status", ALL, () => setPage(1));
  const status = isAssociationStatus(picked) ? picked : undefined;
  const [only, setOnly] = useQueryStates(
    { operatorId: parseAsString, driverProfileId: parseAsString },
    { history: "replace", scroll: false },
  );
  const operatorId = uuidOr(only.operatorId);
  const driverProfileId = uuidOr(only.driverProfileId);

  const filter = { search, status, operatorId, driverProfileId, page, limit: size };
  const query = useQuery({
    queryKey: [...associationsKey, "list", filter],
    queryFn: () => listAssociations(filter),
    placeholderData: keepPreviousData,
  });
  const data = query.data;
  const rows = data?.items ?? [];

  const filtering = !!typed || !!status || !!operatorId || !!driverProfileId;
  const showAll = () => {
    void setOnly({ operatorId: null, driverProfileId: null });
    setPage(1);
  };
  const clear = () => {
    setTyped("");
    setStatus(ALL);
    showAll();
  };

  const Driver = ({ a }: { a: Association }) => {
    const name = a.driver.name || a.driver.email || a.driver.profileId;
    return (
      <div className="min-w-0">
        {a.driver.userId ? (
          <Link
            href={`/drivers/${encodeURIComponent(a.driver.userId)}`}
            className="block truncate font-medium hover:text-primary hover:underline"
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
  const Fleet = ({ a }: { a: Association }) => (
    <div className="flex min-w-0 flex-col items-start gap-1">
      {a.fleet.userId ? (
        <Link
          href={fleetHref(a.fleet.userId)}
          className="max-w-full truncate hover:text-primary hover:underline"
        >
          {a.fleet.name || a.fleet.id}
        </Link>
      ) : (
        <span className="max-w-full truncate">{a.fleet.name || a.fleet.id || "—"}</span>
      )}
      <FleetBlockedBadge value={a} />
    </div>
  );
  const Contract = ({ a }: { a: Association }) => (
    <div className="min-w-0">
      <div>{contractStatus(a.contract.status)}</div>
      {a.contract.reference && (
        <div className="truncate text-xs text-muted-foreground">{a.contract.reference}</div>
      )}
    </div>
  );
  const View = ({ a }: { a: Association }) => (
    <Button asChild size="sm" variant="outline">
      <Link
        href={associationHref(a.id)}
        aria-label={t("viewOf", { name: a.driver.name || a.driver.email })}
      >
        <Eye aria-hidden />
        {t("view")}
      </Link>
    </Button>
  );
  const startedBy = (a: Association) =>
    a.initiatedBy === "OPERATOR" || a.initiatedBy === "DRIVER"
      ? t(`startedBy.${a.initiatedBy}`)
      : "—";
  const changed = (a: Association) => (a.updatedAt ? format.dateTime(a.updatedAt) : "—");

  return (
    <div className="flex flex-col gap-5">
      <PageBanner title={tNav("driverAssociations")} subtitle={t("body")} />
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
            <SelectTrigger className="w-full sm:w-60" aria-label={t("filter")}>
              <span className="text-muted-foreground">{t("filter")}:</span>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("all")}</SelectItem>
              {FILTERS.map((s) => (
                <SelectItem key={s} value={s}>
                  {t(`status.${s}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />
      {(operatorId || driverProfileId) && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>
            {t(
              operatorId && driverProfileId ? "onlyBoth" : operatorId ? "onlyFleet" : "onlyDriver",
            )}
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
                      <Building2 aria-hidden />
                      {t("col.fleet")}
                    </TableHead>
                    <TableHead>
                      <CircleCheck aria-hidden />
                      {t("col.status")}
                    </TableHead>
                    <TableHead>
                      <FileText aria-hidden />
                      {t("col.contract")}
                    </TableHead>
                    <TableHead className="max-xl:hidden">{t("col.startedBy")}</TableHead>
                    <TableHead className="max-xl:hidden">
                      <Clock aria-hidden />
                      {t("col.changed")}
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
                      <TableCell className="max-w-56">
                        <Driver a={a} />
                      </TableCell>
                      <TableCell className="max-w-48">
                        <Fleet a={a} />
                      </TableCell>
                      <TableCell>
                        <AssociationBadge status={a.status} />
                      </TableCell>
                      <TableCell className="max-w-44">
                        <Contract a={a} />
                      </TableCell>
                      <TableCell className="max-xl:hidden">{startedBy(a)}</TableCell>
                      <TableCell className="whitespace-nowrap max-xl:hidden">
                        {changed(a)}
                      </TableCell>
                      <TableCell className="text-right">
                        <View a={a} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="flex flex-col divide-y lg:hidden">
              {rows.map((a) => (
                <li key={a.id} className="flex flex-col gap-2 px-2 py-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <Driver a={a} />
                    <AssociationBadge status={a.status} />
                  </div>
                  <Fleet a={a} />
                  <span className="text-xs text-muted-foreground">
                    {t("col.contract")}: {contractStatus(a.contract.status)}
                    {a.contract.reference && ` · ${a.contract.reference}`}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t("col.startedBy")}: {startedBy(a)} · {t("col.changed")}: {changed(a)}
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
