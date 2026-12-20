"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  Building2,
  CalendarRange,
  CircleCheck,
  FileBadge,
  FileText,
  RefreshCw,
  Send,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { StatusBadge } from "@/components/badges/status-badge";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { useClientPaging } from "@/components/page/list-parts";
import { usePermission } from "@/components/session/permissions";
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
import { useServiceMutation } from "@/hooks/queries/use-service-mutation";
import { Link } from "@/i18n/navigation";
import { useFormat } from "@/lib/use-format";
import {
  LICENCE_RENEWAL_STATUSES,
  listLicenceRenewals,
  reviewLicenceRenewal,
  type LicenceRenewal,
} from "@/services/registration-review";
import { fleetHref } from "@/features/people/fleet-data";
import { ReasonDialog } from "./reason-dialog";
import { useReviewProblem, type ReviewProblem } from "./review-problem";

export const licenceRenewalsKey = ["review", "licence-renewals"] as const;

export const renewalsQuery = (status: string) => ({
  queryKey: [...licenceRenewalsKey, status],
  queryFn: () => listLicenceRenewals({ status, limit: 100 }),
  placeholderData: keepPreviousData,
});

const nameOf = (r: LicenceRenewal) => r.operator.tradingName || r.operator.imtLicenceNumber || "—";

/**
 * Approve / Reject one IMT licence renewal (plan PA4). Approve writes the
 * asked dates onto the operator; Reject needs a reason (5–500) the operator
 * sees. Needs `fleet:approve`. Used on the renewals page and on the
 * operator's detail page.
 */
export function RenewalDecision({
  renewal,
  size = "sm",
  stacked = false,
}: {
  renewal: LicenceRenewal;
  size?: "default" | "sm";
  /** Buttons one above the other (the table's narrow last column). */
  stacked?: boolean;
}) {
  const t = useTranslations("review.renewals");
  const format = useFormat();
  const allowed = usePermission();
  const problemOf = useReviewProblem();
  const [open, setOpen] = useState<"APPROVED" | "REJECTED" | null>(null);
  const [problem, setProblem] = useState<ReviewProblem | null>(null);
  const name = nameOf(renewal);
  const close = () => {
    setOpen(null);
    setProblem(null);
  };
  const mutation = useServiceMutation({
    mutationFn: (v: { decision: "APPROVED" | "REJECTED"; reason?: string }) =>
      reviewLicenceRenewal({ id: renewal.id, ...v }),
    invalidate: [[...licenceRenewalsKey]],
    onSuccess: (_result, v) => {
      toast.success(t(v.decision === "APPROVED" ? "approved" : "rejected", { name }));
      close();
    },
    onError: (error) => setProblem(problemOf(error)),
  });

  if (renewal.status !== "PENDING" || !allowed("fleet", "approve")) return null;
  const date = (iso: string | null) => (iso ? format.date(iso) : t("notGiven"));

  return (
    <>
      <div className={stacked ? "flex flex-col gap-1.5" : "flex flex-wrap gap-2"}>
        <Button size={size} variant="success" onClick={() => setOpen("APPROVED")}>
          {t("approve")}
        </Button>
        <Button size={size} variant="outline" onClick={() => setOpen("REJECTED")}>
          {t("reject")}
        </Button>
      </div>
      <ReasonDialog
        open={open === "APPROVED"}
        title={t("approveTitle", { name })}
        description={t("approveBody", {
          issued: date(renewal.issuedAt),
          expires: date(renewal.expiresAt),
        })}
        confirmLabel={t("approve")}
        tone="success"
        pending={mutation.isPending}
        problem={problem}
        onConfirm={() => mutation.mutate({ decision: "APPROVED" })}
        onClose={close}
      />
      <ReasonDialog
        open={open === "REJECTED"}
        title={t("rejectTitle", { name })}
        description={t("rejectBody")}
        confirmLabel={t("reject")}
        tone="destructive"
        needsReason
        pending={mutation.isPending}
        problem={problem}
        onConfirm={({ reason }) => mutation.mutate({ decision: "REJECTED", reason })}
        onClose={close}
      />
    </>
  );
}

/** The asked dates, "issued → expires". */
function AskedDates({ r }: { r: LicenceRenewal }) {
  const t = useTranslations("review.renewals");
  const format = useFormat();
  return (
    <span className="whitespace-nowrap">
      {r.issuedAt ? format.date(r.issuedAt) : t("notGiven")} →{" "}
      <span className="font-medium">{r.expiresAt ? format.date(r.expiresAt) : t("notGiven")}</span>
    </span>
  );
}

function FileLink({ r }: { r: LicenceRenewal }) {
  const t = useTranslations("review.renewals");
  return r.documentUrl ? (
    <a
      href={r.documentUrl}
      target="_blank"
      rel="noreferrer"
      className="text-primary inline-flex items-center gap-1 hover:underline"
    >
      <FileText aria-hidden className="size-3.5" />
      {t("openFile")}
    </a>
  ) : (
    <span className="text-muted-foreground">{t("noFile")}</span>
  );
}

/** All renewal requests by status, Pending first (plan PA4). */
export function LicenceRenewalsCard() {
  const t = useTranslations("review.renewals");
  const tStatus = useTranslations("status.licenceRenewal");
  const format = useFormat();
  const [status, setStatus] = useState<string>("PENDING");
  const query = useQuery(renewalsQuery(status));
  const items = query.data?.items ?? [];
  const paging = useClientPaging(items.length, status);
  const rows = paging.pageOf(items);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileBadge aria-hidden className="size-4.5 text-primary" />
          {t("title")}
          {status === "PENDING" && !!query.data?.total && (
            <Badge variant="warning">{query.data.total}</Badge>
          )}
        </CardTitle>
        <CardDescription>{t("body")}</CardDescription>
        <CardAction className="flex items-center gap-2">
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-48" aria-label={t("statusLabel")}>
              <span className="text-muted-foreground">{t("statusLabel")}:</span>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LICENCE_RENEWAL_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {tStatus(s)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
            {status === "PENDING" ? t("emptyPending") : t("empty")}
          </p>
        ) : (
          <>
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
                      <FileBadge aria-hidden />
                      {t("col.licence")}
                    </TableHead>
                    <TableHead>
                      <CalendarRange aria-hidden />
                      {t("col.asked")}
                    </TableHead>
                    <TableHead>
                      <FileText aria-hidden />
                      {t("col.file")}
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
                  {rows.map((r, index) => (
                    <TableRow key={r.id}>
                      <TableCell className="text-center text-muted-foreground tabular-nums">
                        {paging.number(index)}
                      </TableCell>
                      <TableCell>
                        <Link
                          href={fleetHref(r.operator.userId)}
                          className="font-medium hover:text-primary hover:underline"
                        >
                          {nameOf(r)}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <div>{r.operator.imtLicenceNumber || "—"}</div>
                        <div className="text-muted-foreground text-xs">
                          {r.operator.currentExpiresAt
                            ? t("today", { date: format.date(r.operator.currentExpiresAt) })
                            : t("noToday")}
                        </div>
                      </TableCell>
                      <TableCell>
                        <AskedDates r={r} />
                      </TableCell>
                      <TableCell>
                        <FileLink r={r} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {r.submittedAt ? format.dateTime(r.submittedAt) : "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge kind="licenceRenewal" value={r.status} />
                        {r.rejectionReason && (
                          <div className="text-muted-foreground mt-1 max-w-56 text-xs">
                            {r.rejectionReason}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <RenewalDecision renewal={r} stacked />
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
                    <Link href={fleetHref(r.operator.userId)} className="truncate font-medium">
                      {nameOf(r)}
                    </Link>
                    <StatusBadge kind="licenceRenewal" value={r.status} />
                  </div>
                  <div className="text-muted-foreground text-xs">
                    {r.operator.imtLicenceNumber || "—"} · <AskedDates r={r} />
                  </div>
                  <FileLink r={r} />
                  <RenewalDecision renewal={r} />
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

/**
 * On an operator's detail page: its pending renewal, if any, with the same
 * Approve / Reject (plan PA4). Nothing when there is none.
 */
export function OperatorPendingRenewal({ userId }: { userId: string }) {
  const t = useTranslations("review.renewals");
  const format = useFormat();
  const query = useQuery(renewalsQuery("PENDING"));
  const renewal = query.data?.items.find((r) => r.operator.userId === userId);
  if (!renewal) return null;
  return (
    <InlineAlert tone="warning">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="font-medium">{t("detailTitle")}</span>
          <span>
            {t("detailBody", {
              issued: renewal.issuedAt ? format.date(renewal.issuedAt) : t("notGiven"),
              expires: renewal.expiresAt ? format.date(renewal.expiresAt) : t("notGiven"),
            })}
          </span>
        </div>
        <RenewalDecision renewal={renewal} />
      </div>
    </InlineAlert>
  );
}
