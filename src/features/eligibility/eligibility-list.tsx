"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CircleCheck, Clock, ListX, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { Pagination } from "@/components/data/pagination";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import { ListCard, ListToolbar, TableRowsSkeleton } from "@/components/page/list-parts";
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
import { driversQuery } from "@/features/people/queries";
import { useUrlFilter } from "@/features/people/use-url-filter";
import { Link } from "@/i18n/navigation";
import { useFormat } from "@/lib/use-format";
import { useSettled } from "@/lib/use-settled";
import { cn } from "@/lib/utils";
import { listDriverEligibility, type DriverEligibility } from "@/services/eligibility";
import { Reasons, VerdictBadge } from "./eligibility-parts";
import { eligibilityHref, eligibilityKey } from "./queries";

const ALL = "ALL";
const SIZES = [20, 50, 100] as const;

/**
 * Who can take rides now (module 4 plan MA3). Search, filter and pages run at
 * the API. Rows open the driver's eligibility page (MA4).
 */
export function EligibilityList() {
  const t = useTranslations("eligibility");
  const tNav = useTranslations("nav.items");
  const format = useFormat();
  const [typed, setTyped] = useState("");
  const search = useSettled(typed.trim());
  const [page, setPage] = useState(1);
  const [size, setSize] = useState<number>(SIZES[0]);
  const [verdict, setVerdict] = useUrlFilter("eligible", ALL, () => setPage(1));
  const eligible = verdict === "true" ? true : verdict === "false" ? false : undefined;

  const query = useQuery({
    queryKey: [...eligibilityKey, "list", { search, eligible, page, size }],
    queryFn: () => listDriverEligibility({ search, eligible, page, limit: size }),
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

  const filtering = !!typed || eligible !== undefined;
  const clear = () => {
    setTyped("");
    setVerdict(ALL);
    setPage(1);
  };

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
        filters={
          <Select value={eligible === undefined ? ALL : verdict} onValueChange={setVerdict}>
            <SelectTrigger className="w-full sm:w-52" aria-label={t("filter.label")}>
              <span className="text-muted-foreground">{t("filter.label")}:</span>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("filter.all")}</SelectItem>
              <SelectItem value="true">{t("verdict.yes")}</SelectItem>
              <SelectItem value="false">{t("verdict.no")}</SelectItem>
            </SelectContent>
          </Select>
        }
      />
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
