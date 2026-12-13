"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ClipboardCheck,
  Clock,
  RefreshCw,
  Send,
  ShieldCheck,
  UserRound,
  Workflow,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { StatusBadge } from "@/components/badges/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link } from "@/i18n/navigation";
import { useClientPaging } from "@/components/page/list-parts";
import { useFormat } from "@/lib/use-format";
import { useMounted } from "@/lib/use-mounted";
import {
  REGISTRATION_METHODS,
  listRegistrations,
  type RegistrationSummary,
} from "@/services/registration-review";
import { QUEUE_LIMIT, QueueSearch, matchesSearch } from "./queue-search";

export const registrationQueueKey = ["review", "registrations"] as const;
const STATUSES = ["SUBMITTED", "DRAFT", "COMPLETED", "CANCELLED"] as const;
type Status = (typeof STATUSES)[number];

/** The review page of one registration (admin_plan.md R4). */
export const registrationHref = (id: string) => `/drivers/registrations/${encodeURIComponent(id)}`;

/**
 * Driver registrations from the real API (admin_plan.md R3, guide §3), on top
 * of Drivers. Replaces the old one-click "Approve onboarding": deciding now
 * happens on the registration's own page, in the guide's order.
 */
export function RegistrationQueueCard() {
  const t = useTranslations("review.registrations");
  const format = useFormat();
  const [status, setStatus] = useState<Status>("SUBMITTED");
  const [method, setMethod] = useState<string>("ALL");
  const filter = {
    status,
    method: method === "ALL" ? undefined : method,
    page: 1,
    limit: QUEUE_LIMIT,
  };
  const query = useQuery({
    queryKey: [...registrationQueueKey, filter],
    queryFn: () => listRegistrations(filter),
    placeholderData: keepPreviousData,
  });
  // The waiting count stays on the title whatever tab is open.
  const waiting = useQuery({
    queryKey: [...registrationQueueKey, "waiting"],
    queryFn: () => listRegistrations({ status: "SUBMITTED", page: 1, limit: 1 }),
  });
  const data = query.data;
  const [search, setSearch] = useState("");
  const tSearch = useTranslations("review.search");
  const found = (data?.items ?? []).filter((r) =>
    matchesSearch(search, r.driver.name, r.driver.email, r.driver.phone),
  );
  const paging = useClientPaging(found.length, `${search}|${status}|${method}`);
  const rows = paging.pageOf(found);
  const mounted = useMounted();
  const action = status === "SUBMITTED" ? t("review") : t("open");

  const reset = (next: () => void) => next();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ClipboardCheck aria-hidden className="size-4.5 text-primary" />
          {t("title")}
          {/* After mount only: the sidebar shares this count and may have it before
              the page hydrates (its loading.tsx boundary), which would not match the HTML. */}
          {mounted && !!waiting.data?.total && (
            <Badge variant="warning">{waiting.data.total}</Badge>
          )}
        </CardTitle>
        <CardDescription>{t("body")}</CardDescription>
        <CardAction>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("refresh")}
            onClick={() => void Promise.all([query.refetch(), waiting.refetch()])}
            disabled={query.isFetching}
          >
            <RefreshCw aria-hidden className={query.isFetching ? "animate-spin" : undefined} />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <QueueSearch
          value={search}
          onChange={setSearch}
          placeholder={tSearch("drivers")}
          loaded={data?.items.length}
          total={data?.total}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Tabs value={status} onValueChange={(v) => reset(() => setStatus(v as Status))}>
            <TabsList className="max-w-full overflow-x-auto">
              {STATUSES.map((s) => (
                <TabsTrigger key={s} value={s}>
                  {t(`tab.${s}`)}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <Select value={method} onValueChange={(v) => reset(() => setMethod(v))}>
            <SelectTrigger className="w-56" aria-label={t("method.label")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {["ALL", ...REGISTRATION_METHODS].map((m) => (
                <SelectItem key={m} value={m}>
                  {t(`method.${m as "ALL"}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {query.isPending ? (
          <div className="flex flex-col gap-2" aria-busy>
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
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
          <p className="text-muted-foreground py-6 text-center text-sm">
            {search ? tSearch("noMatch", { q: search }) : t(`empty.${status}`)}
          </p>
        ) : (
          <div className={query.isFetching ? "opacity-60 transition-opacity" : undefined}>
            <div className="max-md:hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12 text-center">#</TableHead>
                    <TableHead>
                      <UserRound aria-hidden />
                      {t("col.driver")}
                    </TableHead>
                    <TableHead>
                      <Workflow aria-hidden />
                      {t("col.method")}
                    </TableHead>
                    <TableHead>
                      <Send aria-hidden />
                      {t("col.submitted")}
                    </TableHead>
                    <TableHead>
                      <Clock aria-hidden />
                      {t("col.updated")}
                    </TableHead>
                    <TableHead>
                      <ShieldCheck aria-hidden />
                      {t("col.kyc")}
                    </TableHead>
                    <TableHead className="w-0" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r, index) => (
                    <TableRow key={r.id}>
                      <TableCell className="text-center text-muted-foreground tabular-nums">
                        {paging.number(index)}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{r.driver.name || "—"}</div>
                        <div className="text-muted-foreground text-xs">
                          {r.driver.email}
                          {r.driver.phone && ` · ${r.driver.phone}`}
                        </div>
                      </TableCell>
                      <TableCell>{methodLabel(t, r)}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        {r.submittedAt ? format.dateTime(r.submittedAt) : t("notSent")}
                      </TableCell>
                      <TableCell className="text-muted-foreground whitespace-nowrap">
                        {r.updatedAt ? format.relative(r.updatedAt) : "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge kind="kyc" value={r.driver.kycStatus} />
                      </TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          variant={status === "SUBMITTED" ? "default" : "outline"}
                          asChild
                        >
                          <Link href={registrationHref(r.id)}>{action}</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="flex flex-col gap-2 md:hidden">
              {rows.map((r) => (
                <li key={r.id} className="flex flex-col gap-2 rounded-lg border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-medium">{r.driver.name || "—"}</div>
                      <div className="text-muted-foreground truncate text-xs">{r.driver.email}</div>
                    </div>
                    <StatusBadge kind="kyc" value={r.driver.kycStatus} />
                  </div>
                  <div className="text-muted-foreground text-xs">
                    {methodLabel(t, r)} ·{" "}
                    {r.submittedAt ? format.dateTime(r.submittedAt) : t("notSent")}
                  </div>
                  <Button
                    size="sm"
                    variant={status === "SUBMITTED" ? "default" : "outline"}
                    asChild
                  >
                    <Link href={registrationHref(r.id)}>{action}</Link>
                  </Button>
                </li>
              ))}
            </ul>
            {paging.footer && (
              <div className="-mx-(--card-spacing) mt-3 -mb-(--card-spacing)">{paging.footer}</div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function methodLabel(
  t: ReturnType<typeof useTranslations<"review.registrations">>,
  r: RegistrationSummary,
) {
  return r.method === "UNKNOWN" ? "—" : t(`method.${r.method}`);
}
