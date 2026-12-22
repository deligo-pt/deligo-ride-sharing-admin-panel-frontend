"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CircleCheck, Clock, ListX, UserRound, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryState } from "nuqs";
import { Pagination } from "@/components/data/pagination";
import { EmptyState, ErrorState } from "@/components/feedback/states";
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
import { driversQuery } from "@/features/people/queries";
import { useUrlFilter } from "@/features/people/use-url-filter";
import { Link } from "@/i18n/navigation";
import { useFormat } from "@/lib/use-format";
import { useSettled } from "@/lib/use-settled";
import { cn } from "@/lib/utils";
import { uuidOr } from "@/services/assignments";
import {
  CANONICAL_REASONS,
  ELIGIBILITY_STATUSES,
  FILTER_SCOPES,
  isEligibilityStatus,
  isFilterScope,
  isKycStatus,
  KYC_STATUSES,
  listDriverEligibility,
  type DriverEligibility,
} from "@/services/eligibility";
import { Reasons, useReasonLabel, VerdictBadge } from "./eligibility-parts";
import { eligibilityHref, eligibilityKey } from "./queries";

const ALL = "ALL";
const SIZES = [20, 50, 100] as const;

const yesNo = (v: string) => (v === "true" ? true : v === "false" ? false : undefined);

/** One filter box: "Label: value", "All" first. */
function FilterSelect({
  label,
  all,
  value,
  onChange,
  options,
}: {
  label: string;
  all: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-full min-w-0 justify-start bg-card" aria-label={label}>
        <span className="shrink-0 text-muted-foreground">{label}:</span>
        <span className="min-w-0 flex-1 truncate text-left">
          <SelectValue />
        </span>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{all}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * Who can take rides now (module 4 plan MA3, module 8 plan EA1). Search,
 * filters and pages run at the API; every filter is in the URL. `?operatorId=`
 * (from a fleet's page) shows one fleet. Rows open the driver's page (MA4).
 */
export function EligibilityList() {
  const t = useTranslations("eligibility");
  const tNav = useTranslations("nav.items");
  const format = useFormat();
  const [typed, setTyped] = useState("");
  const search = useSettled(typed.trim());
  const [page, setPage] = useState(1);
  const [size, setSize] = useState<number>(SIZES[0]);
  const tStatus = useTranslations("eligibility.verdict");
  const tKyc = useTranslations("status.driverVerification");
  const reasonLabel = useReasonLabel();
  const reset = () => setPage(1);
  const [statusPick, setStatus] = useUrlFilter("status", ALL, reset);
  const [reasonPick, setReason] = useUrlFilter("reason", ALL, reset);
  const [areaPick, setArea] = useUrlFilter("area", ALL, reset);
  const [kycPick, setKyc] = useUrlFilter("kyc", ALL, reset);
  const [onlinePick, setOnline] = useUrlFilter("online", ALL, reset);
  const [qualifiedPick, setQualified] = useUrlFilter("qualified", ALL, reset);
  const [fleetPick, setFleet] = useQueryState(
    "operatorId",
    parseAsString.withOptions({ history: "replace", scroll: false }),
  );
  // A hand-typed URL can hold anything: only values the API takes are used.
  const filter = {
    search,
    status: isEligibilityStatus(statusPick) ? statusPick : undefined,
    reasonCode: (CANONICAL_REASONS as readonly string[]).includes(reasonPick)
      ? reasonPick
      : undefined,
    scope: isFilterScope(areaPick) ? areaPick : undefined,
    kycStatus: isKycStatus(kycPick) ? kycPick : undefined,
    online: yesNo(onlinePick),
    qualified: yesNo(qualifiedPick),
    operatorId: uuidOr(fleetPick ?? ""),
    page,
    limit: size,
  };
  const reasonOptions = CANONICAL_REASONS.map((code) => ({
    value: code,
    label: reasonLabel({ code, message: "" }),
  })).sort((a, b) => a.label.localeCompare(b.label));

  const query = useQuery({
    queryKey: [...eligibilityKey, "list", filter],
    queryFn: () => listDriverEligibility(filter),
    placeholderData: keepPreviousData,
  });
  const data = query.data;
  const rows = data?.items ?? [];
  // The account list fills in a name when the API leaves it out.
  const accounts = useQuery({
    ...driversQuery,
    enabled: rows.some((r) => !r.name),
  });
  const account = (r: DriverEligibility) =>
    accounts.data?.find((u) => u.driver?.profileId === r.driverProfileId);

  const filtering =
    !!typed ||
    [statusPick, reasonPick, areaPick, kycPick, onlinePick, qualifiedPick].some((v) => v !== ALL) ||
    !!filter.operatorId;
  const showAllFleets = () => {
    void setFleet(null);
    setPage(1);
  };
  const clear = () => {
    setTyped("");
    for (const set of [setStatus, setReason, setArea, setKyc, setOnline, setQualified]) set(ALL);
    showAllFleets();
  };
  const fleetName = rows.find((r) => r.fleet.id === filter.operatorId)?.fleet.name;

  const Driver = ({ r }: { r: DriverEligibility }) => {
    const a = account(r);
    const email = r.email || a?.email || "";
    const name = r.name || a?.name || email || r.driverProfileId;
    return (
      <div className="min-w-0">
        {r.driverProfileId ? (
          <Link
            href={eligibilityHref(r.driverProfileId)}
            className="block truncate font-medium hover:text-primary hover:underline"
          >
            {name}
          </Link>
        ) : (
          <span className="block truncate font-medium">{name}</span>
        )}
        {email && email !== name && (
          <div className="truncate text-xs text-muted-foreground">{email}</div>
        )}
      </div>
    );
  };
  const checked = (r: DriverEligibility) =>
    r.calculatedAt ? format.dateTime(r.calculatedAt) : "—";

  return (
    <div className="flex flex-col gap-5">
      <PageBanner title={tNav("driverEligibility")} subtitle={t("body")} />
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
      />
      {/* Six filters: their own row, an even grid that wraps by screen size. */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <FilterSelect
          label={t("filters.status")}
          all={t("filters.all")}
          value={filter.status ?? ALL}
          onChange={setStatus}
          options={ELIGIBILITY_STATUSES.map((v) => ({ value: v, label: tStatus(v) }))}
        />
        <FilterSelect
          label={t("filters.reason")}
          all={t("filters.all")}
          value={filter.reasonCode ?? ALL}
          onChange={setReason}
          options={reasonOptions}
        />
        <FilterSelect
          label={t("filters.area")}
          all={t("filters.all")}
          value={filter.scope ?? ALL}
          onChange={setArea}
          options={FILTER_SCOPES.map((v) => ({ value: v, label: t(`scope.${v}`) }))}
        />
        <FilterSelect
          label={t("filters.kyc")}
          all={t("filters.all")}
          value={filter.kycStatus ?? ALL}
          onChange={setKyc}
          options={KYC_STATUSES.map((v) => ({ value: v, label: tKyc(v) }))}
        />
        <FilterSelect
          label={t("filters.online")}
          all={t("filters.all")}
          value={filter.online === undefined ? ALL : String(filter.online)}
          onChange={setOnline}
          options={[
            { value: "true", label: t("filters.onlineYes") },
            { value: "false", label: t("filters.onlineNo") },
          ]}
        />
        <FilterSelect
          label={t("filters.qualified")}
          all={t("filters.all")}
          value={filter.qualified === undefined ? ALL : String(filter.qualified)}
          onChange={setQualified}
          options={[
            { value: "true", label: t("filters.yes") },
            { value: "false", label: t("filters.no") },
          ]}
        />
      </div>
      {filter.operatorId && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>{fleetName ? t("onlyFleetNamed", { name: fleetName }) : t("onlyFleet")}</span>
          <Button variant="outline" size="sm" onClick={showAllFleets}>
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
          <ErrorState
            error={query.error}
            onRetry={() => void query.refetch()}
            title={t("loadFailed")}
          />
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
                      <CircleCheck aria-hidden />
                      {t("col.verdict")}
                    </TableHead>
                    <TableHead>
                      <ListX aria-hidden />
                      {t("col.reasons")}
                    </TableHead>
                    <TableHead className="max-xl:hidden">
                      <Clock aria-hidden />
                      {t("col.checked")}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r, index) => (
                    <TableRow key={r.driverProfileId}>
                      <TableCell className="text-center text-muted-foreground tabular-nums">
                        {(page - 1) * size + index + 1}
                      </TableCell>
                      <TableCell className="max-w-64">
                        <Driver r={r} />
                      </TableCell>
                      <TableCell>
                        <VerdictBadge value={r} />
                      </TableCell>
                      <TableCell className="whitespace-normal">
                        <Reasons value={r} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap max-xl:hidden">
                        {checked(r)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="flex flex-col divide-y lg:hidden">
              {rows.map((r) => (
                <li key={r.driverProfileId} className="flex flex-col gap-2 px-2 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <Driver r={r} />
                    <VerdictBadge value={r} />
                  </div>
                  <Reasons value={r} />
                  <span className="text-xs text-muted-foreground">
                    {t("col.checked")}: {checked(r)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </ListCard>
    </div>
  );
}
