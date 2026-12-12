"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, ClipboardCheck, RefreshCw } from "lucide-react";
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
import { useFormat } from "@/lib/use-format";
import { listOperatorApplicants, type OperatorApplicant } from "@/services/registration-review";
import { OperatorReviewSheet } from "./operator-review-sheet";

export const operatorQueueKey = ["review", "operators"] as const;
const PAGE_SIZE = 20;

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
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const query = useQuery({
    queryKey: [...operatorQueueKey, page],
    queryFn: () => listOperatorApplicants(page, PAGE_SIZE),
    placeholderData: keepPreviousData,
  });
  const data = query.data;
  // The panel keeps the item it opened with (the API has no single-operator read).
  const open = data?.items.find((o) => o.userId === openId) ?? null;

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
      <CardContent>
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
        ) : data!.items.length === 0 ? (
          <p className="text-muted-foreground py-6 text-center text-sm">{t("empty")}</p>
        ) : (
          <>
            {/* Desktop: table. Phone: one card per operator. */}
            <div className="max-md:hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("col.company")}</TableHead>
                    <TableHead>{t("col.contact")}</TableHead>
                    <TableHead>{t("col.nif")}</TableHead>
                    <TableHead>{t("col.licence")}</TableHead>
                    <TableHead>{t("col.submitted")}</TableHead>
                    <TableHead>{t("col.status")}</TableHead>
                    <TableHead className="w-0" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data!.items.map((o) => (
                    <TableRow key={o.userId}>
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
                        <Button size="sm" onClick={() => setOpenId(o.userId)}>
                          {t("review")}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="flex flex-col gap-2 md:hidden">
              {data!.items.map((o) => (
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
                  <Button size="sm" onClick={() => setOpenId(o.userId)}>
                    {t("review")}
                  </Button>
                </li>
              ))}
            </ul>
            {data!.totalPages > 1 && (
              <div className="mt-3 flex items-center justify-end gap-2 text-sm">
                <span className="text-muted-foreground">
                  {t("page", { page: data!.page, pages: data!.totalPages })}
                </span>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={t("prev")}
                  disabled={page <= 1 || query.isFetching}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft aria-hidden />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={t("next")}
                  disabled={page >= data!.totalPages || query.isFetching}
                  onClick={() => setPage((p) => p + 1)}
                >
                  <ChevronRight aria-hidden />
                </Button>
              </div>
            )}
          </>
        )}
      </CardContent>
      <OperatorReviewSheet operator={open} onClose={() => setOpenId(null)} />
    </Card>
  );
}
