"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  Building2,
  CircleCheck,
  ClipboardCheck,
  FileBadge,
  Hash,
  Mail,
  RefreshCw,
  Send,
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
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useClientPaging } from "@/components/page/list-parts";
import { Link } from "@/i18n/navigation";
import { useFormat } from "@/lib/use-format";
import { listOperatorApplicants, type OperatorApplicant } from "@/services/registration-review";
import { operatorHref } from "./operator-review-page";
import { QUEUE_LIMIT, QueueSearch, matchesSearch } from "./queue-search";

export const operatorQueueKey = ["review", "operators"] as const;

/** Trading name, else legal name, else the person, else the e-mail. */
export const operatorTitle = (o: OperatorApplicant) =>
  o.company.tradingName || o.company.legalName || o.name || o.email;

/**
 * Fleet managers (TVDE operators) waiting for a decision (admin_plan.md R2,
 * guide §7), on top of Fleet managers. "Review" opens the side panel with the
 * details, documents, licence expiry and the decision.
 */
export function OperatorReviewCard() {
  const t = useTranslations("review.operator");
  const format = useFormat();
  const query = useQuery({
    queryKey: [...operatorQueueKey, "all"],
    queryFn: () => listOperatorApplicants(1, QUEUE_LIMIT),
    placeholderData: keepPreviousData,
  });
  const data = query.data;
  const [search, setSearch] = useState("");
  const tSearch = useTranslations("review.search");
  const found = (data?.items ?? []).filter((o) =>
    matchesSearch(
      search,
      o.name,
      o.email,
      o.phone,
      o.company.tradingName,
      o.company.legalName,
      o.company.nif,
      o.company.contactEmail,
    ),
  );
  const paging = useClientPaging(found.length, `${search}`);
  const rows = paging.pageOf(found);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ClipboardCheck aria-hidden className="size-4.5 text-primary" />
          {t("title")}
          {!!data?.total && <Badge variant="warning">{data.total}</Badge>}
        </CardTitle>
        <CardDescription>{t("body")}</CardDescription>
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
      <CardContent className="flex flex-col gap-3">
        <QueueSearch
          value={search}
          onChange={setSearch}
          placeholder={tSearch("operators")}
          loaded={data?.items.length}
          total={data?.total}
        />
        {query.isPending ? (
          <div className="flex flex-col gap-2" aria-busy>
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
            {search ? tSearch("noMatch", { q: search }) : t("empty")}
          </p>
        ) : (
          <>
            {/* Desktop: table. Phone: one card per operator. */}
            <div className="max-md:hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12 text-center">#</TableHead>
                    <TableHead>
                      <Building2 aria-hidden />
                      {t("col.company")}
                    </TableHead>
                    <TableHead>
                      <Mail aria-hidden />
                      {t("col.contact")}
                    </TableHead>
                    <TableHead>
                      <Hash aria-hidden />
                      {t("col.nif")}
                    </TableHead>
                    <TableHead>
                      <FileBadge aria-hidden />
                      {t("col.licence")}
                    </TableHead>
                    <TableHead>
                      <Send aria-hidden />
                      {t("col.submitted")}
                    </TableHead>
                    <TableHead>
                      <CircleCheck aria-hidden />
                      {t("col.status")}
                    </TableHead>
                    <TableHead className="w-0" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((o, index) => (
                    <TableRow key={o.userId}>
                      <TableCell className="text-center text-muted-foreground tabular-nums">
                        {paging.number(index)}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{operatorTitle(o)}</div>
                        {o.company.legalName && o.company.legalName !== operatorTitle(o) && (
                          <div className="text-muted-foreground text-xs">{o.company.legalName}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div>{o.company.contactEmail || o.email}</div>
                        <div className="text-muted-foreground text-xs">
                          {o.company.contactPhone || o.phone || "—"}
                        </div>
                      </TableCell>
                      <TableCell className="tabular-nums">{o.company.nif || "—"}</TableCell>
                      <TableCell>
                        <div>{o.company.imtLicenceNumber || "—"}</div>
                        <div className="text-muted-foreground text-xs">
                          {o.company.licenceExpiresAt
                            ? t("expires", { date: format.date(o.company.licenceExpiresAt) })
                            : t("noExpiry")}
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {o.company.submittedAt ? format.dateTime(o.company.submittedAt) : "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge kind="operator" value={o.company.status} />
                      </TableCell>
                      <TableCell>
                        <Button size="sm" asChild>
                          <Link href={operatorHref(o.userId)}>{t("review")}</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="flex flex-col gap-2 md:hidden">
              {rows.map((o) => (
                <li key={o.userId} className="flex flex-col gap-2 rounded-lg border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-medium">{operatorTitle(o)}</div>
                      <div className="text-muted-foreground truncate text-xs">
                        {o.company.contactEmail || o.email}
                      </div>
                    </div>
                    <StatusBadge kind="operator" value={o.company.status} />
                  </div>
                  <div className="text-muted-foreground text-xs">
                    {t("col.nif")}: {o.company.nif || "—"} · {t("col.licence")}:{" "}
                    {o.company.imtLicenceNumber || "—"}
                  </div>
                  <Button size="sm" asChild>
                    <Link href={operatorHref(o.userId)}>{t("review")}</Link>
                  </Button>
                </li>
              ))}
            </ul>
            {paging.footer && (
              <div className="-mx-(--card-spacing) mt-3 -mb-(--card-spacing)">{paging.footer}</div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
