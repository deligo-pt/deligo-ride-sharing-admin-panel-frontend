"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Building2, CircleCheck, Clock, Eye, KeyRound, UserRound, X } from "lucide-react";
import { useTranslations } from "next-intl";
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
import { useUrlFilter } from "@/features/people/use-url-filter";
import { isServiceError } from "@/lib/service-error";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { uuidOr } from "@/lib/api/association-types";
import { isMemberStatus, listTeam, MEMBER_STATUSES, type TeamMember } from "@/services/team";
import { MemberBadge, memberName, MemberSheet, teamKey } from "./member-sheet";

const ALL = "ALL";
const SIZES = [20, 50, 100] as const;
/** Reserved by the API and not used: shown when it turns up, not offered. */
const FILTERS = MEMBER_STATUSES.filter((s) => s !== "PENDING_VERIFICATION");

/**
 * Every fleet's team members (module 5 plan OA3). Status, fleet
 * (`?operatorId=`) and pages run at the API, which has no search for them.
 */
export function TeamList() {
  const t = useTranslations("team");
  const tNav = useTranslations("nav.items");
  const format = useFormat();
  const [page, setPage] = useState(1);
  const [size, setSize] = useState<number>(SIZES[0]);
  const [picked, setStatus] = useUrlFilter("status", ALL, () => setPage(1));
  const [fleet, setFleet] = useUrlFilter("operatorId", ALL, () => setPage(1));
  const [openId, setOpenId] = useState<string | null>(null);
  const status = isMemberStatus(picked) ? picked : undefined;
  const operatorId = uuidOr(fleet);

  const filter = { status, operatorId, page, limit: size };
  const query = useQuery({
    queryKey: [...teamKey, filter],
    queryFn: () => listTeam(filter),
    placeholderData: keepPreviousData,
  });
  const data = query.data;
  const rows = data?.items ?? [];
  const open = rows.find((m) => m.id === openId);

  const filtering = !!status || !!operatorId;
  const clear = () => {
    setStatus(ALL);
    setFleet(ALL);
  };
  const since = (m: TeamMember) => {
    const at = m.activatedAt ?? m.invitedAt;
    return at ? format.dateTime(at) : "—";
  };
  const Person = ({ m }: { m: TeamMember }) => (
    <div className="min-w-0">
      <span className="block truncate font-medium">{memberName(m)}</span>
      {m.user.name && m.user.email && (
        <div className="truncate text-xs text-muted-foreground">{m.user.email}</div>
      )}
    </div>
  );
  const View = ({ m }: { m: TeamMember }) => (
    <Button
      size="sm"
      variant="outline"
      onClick={() => setOpenId(m.id)}
      aria-label={t("viewOf", { name: memberName(m) })}
    >
      <Eye aria-hidden />
      {t("view")}
    </Button>
  );

  return (
    <div className="flex flex-col gap-5">
      <PageBanner title={tNav("fleetTeam")} subtitle={t("body")} />
      <ListToolbar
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
      {operatorId && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>{t("onlyFleet")}</span>
          <Button variant="outline" size="sm" onClick={() => setFleet(ALL)}>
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
                      {t("col.member")}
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
                      <KeyRound aria-hidden />
                      {t("col.permissions")}
                    </TableHead>
                    <TableHead className="max-xl:hidden">
                      <Clock aria-hidden />
                      {t("col.since")}
                    </TableHead>
                    <TableHead>
                      <span className="sr-only">{t("view")}</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((m, index) => (
                    <TableRow key={m.id}>
                      <TableCell className="text-center text-muted-foreground tabular-nums">
                        {(page - 1) * size + index + 1}
                      </TableCell>
                      <TableCell className="max-w-56">
                        <Person m={m} />
                      </TableCell>
                      <TableCell className="max-w-48 truncate">{m.fleet.name || "—"}</TableCell>
                      <TableCell>
                        <MemberBadge member={m} />
                      </TableCell>
                      <TableCell className="tabular-nums">{m.permissions.length}</TableCell>
                      <TableCell className="whitespace-nowrap max-xl:hidden">{since(m)}</TableCell>
                      <TableCell className="text-right">
                        <View m={m} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="flex flex-col divide-y lg:hidden">
              {rows.map((m) => (
                <li key={m.id} className="flex flex-col gap-2 px-2 py-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <Person m={m} />
                    <MemberBadge member={m} />
                  </div>
                  <span>{m.fleet.name || "—"}</span>
                  <span className="text-xs text-muted-foreground">
                    {t("col.permissions")}: {m.permissions.length} · {t("col.since")}: {since(m)}
                  </span>
                  <div>
                    <View m={m} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </ListCard>
      {open && <MemberSheet member={open} onClose={() => setOpenId(null)} />}
    </div>
  );
}
