"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, ClipboardCheck, RefreshCw, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { InlineAlert } from "@/components/feedback/inline-alert";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useServiceMutation } from "@/hooks/queries/use-service-mutation";
import { isServiceError } from "@/lib/service-error";
import { useFormat } from "@/lib/use-format";
import {
  approveApplicant,
  listReviews,
  rejectApplicant,
  type ReviewItem,
  type ReviewRole,
} from "@/services/reviews";

const reviewKey = (role: ReviewRole) => ["reviews", role] as const;

/**
 * Applications waiting for a decision, from the real API (6 Dec 2026): on
 * Fleet managers the operators, on Drivers the drivers who sent their registration. Approve opens the
 * account (its next sign-in reaches the dashboard); reject sends a reason the
 * applicant sees and can fix.
 */
export function ReviewQueueCard({ role }: { role: ReviewRole }) {
  const t = useTranslations("reviews");
  const query = useQuery({ queryKey: reviewKey(role), queryFn: () => listReviews(role) });
  const [approving, setApproving] = useState<ReviewItem | null>(null);
  const [rejecting, setRejecting] = useState<ReviewItem | null>(null);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <CardTitle className="flex items-center gap-2">
            <ClipboardCheck aria-hidden className="size-4.5 text-primary" />
            {t(`title.${role}`)}
            {query.data && query.data.length > 0 && (
              <Badge variant="warning">{query.data.length}</Badge>
            )}
          </CardTitle>
          <CardDescription>{t(`body.${role}`)}</CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("refresh")}
            onClick={() => query.refetch()}
            disabled={query.isFetching}
          >
            <RefreshCw aria-hidden className={query.isFetching ? "animate-spin" : undefined} />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {query.isPending ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : query.isError ? (
          <InlineAlert tone="danger">{t("loadFailed")}</InlineAlert>
        ) : query.data.length === 0 ? (
          <p className="text-muted-foreground py-6 text-center text-sm">{t("empty")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {query.data.map((item) => (
              <ReviewRow
                key={item.userId}
                item={item}
                onApprove={() => setApproving(item)}
                onReject={() => setRejecting(item)}
              />
            ))}
          </ul>
        )}
      </CardContent>
      <ApproveDialog item={approving} role={role} onClose={() => setApproving(null)} />
      <RejectDialog item={rejecting} role={role} onClose={() => setRejecting(null)} />
    </Card>
  );
}

/** A known status / document name, or the API's own word. */
function labelOf(
  t: ReturnType<typeof useTranslations<"reviews">>,
  group: "status" | "doc",
  key: string,
) {
  const id = `${group}.${key}` as Parameters<typeof t>[0];
  return t.has(id) ? t(id) : key;
}

const titleOf = (item: ReviewItem) =>
  item.company?.legalName || item.company?.tradingName || item.name || item.email;

function ReviewRow({
  item,
  onApprove,
  onReject,
}: {
  item: ReviewItem;
  onApprove: () => void;
  onReject: () => void;
}) {
  const t = useTranslations("reviews");
  const format = useFormat();
  const [open, setOpen] = useState(false);
  const c = item.company;
  const details: [string, string][] = c
    ? [
        [t("field.legalName"), c.legalName],
        [t("field.tradingName"), c.tradingName],
        [t("field.nif"), c.nif],
        [t("field.imt"), c.imtLicenceNumber],
        [t("field.email"), c.contactEmail || item.email],
        [t("field.phone"), c.contactPhone || item.phone],
      ]
    : [
        [t("field.name"), item.name],
        [t("field.email"), item.email],
        [t("field.phone"), item.phone],
      ];

  return (
    <li className="rounded-lg border">
      <div className="flex flex-wrap items-center gap-3 p-3">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-md text-left"
        >
          <ChevronDown
            aria-hidden
            className={`size-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          />
          <span className="min-w-0">
            <span className="block truncate font-medium">{titleOf(item)}</span>
            <span className="text-muted-foreground block truncate text-xs">
              {item.email}
              {item.submittedAt && ` · ${t("sent", { date: format.dateTime(item.submittedAt) })}`}
            </span>
          </span>
        </button>
        <Badge variant="info">{labelOf(t, "status", item.status)}</Badge>
        <div className="flex gap-2 max-sm:w-full">
          <Button size="sm" variant="outline" onClick={onReject} className="max-sm:flex-1">
            <X aria-hidden />
            {t("reject")}
          </Button>
          <Button size="sm" onClick={onApprove} className="max-sm:flex-1">
            <Check aria-hidden />
            {t("approve")}
          </Button>
        </div>
      </div>
      {open && (
        <div className="border-t p-3 text-sm">
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {details.map(([label, value]) => (
              <div key={label}>
                <dt className="text-muted-foreground text-xs">{label}</dt>
                <dd className="break-words">{value || "—"}</dd>
              </div>
            ))}
          </dl>
          <p className="text-muted-foreground mt-3 text-xs">{t("documents")}</p>
          {item.documents.length === 0 ? (
            <p>—</p>
          ) : (
            <ul className="mt-1 flex flex-wrap gap-1.5">
              {item.documents.map((d) => (
                <li key={d.id || d.type}>
                  <Badge variant="neutral">{labelOf(t, "doc", d.type)}</Badge>
                </li>
              ))}
            </ul>
          )}
          <p className="text-muted-foreground mt-2 text-xs">{t("filesHint")}</p>
        </div>
      )}
    </li>
  );
}

function problemOf(error: unknown, t: ReturnType<typeof useTranslations>) {
  if (isServiceError(error)) {
    if (error.code === "CONFLICT") return t("conflict");
    if (error.code === "NOT_FOUND") return t("gone");
    if (error.message) return error.message;
  }
  return t("failed");
}

function ApproveDialog({
  item,
  role,
  onClose,
}: {
  item: ReviewItem | null;
  role: ReviewRole;
  onClose: () => void;
}) {
  const t = useTranslations("reviews");
  const [problem, setProblem] = useState<string | null>(null);
  const approve = useServiceMutation({
    mutationFn: approveApplicant,
    invalidate: [reviewKey(role)],
    onSuccess: () => {
      toast.success(t("approved", { name: item ? titleOf(item) : "" }));
      onClose();
    },
    onError: (error) => setProblem(problemOf(error, t)),
  });
  return (
    <AlertDialog
      open={!!item}
      onOpenChange={(open) => {
        if (!open && !approve.isPending) {
          setProblem(null);
          onClose();
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("approveTitle")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("approveBody", { name: item ? titleOf(item) : "" })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {problem && <InlineAlert tone="danger">{problem}</InlineAlert>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={approve.isPending}>{t("cancel")}</AlertDialogCancel>
          <Button
            disabled={approve.isPending}
            onClick={() => item && (setProblem(null), approve.mutate(item.userId))}
          >
            {approve.isPending ? t("working") : t("approve")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function RejectDialog({
  item,
  role,
  onClose,
}: {
  item: ReviewItem | null;
  role: ReviewRole;
  onClose: () => void;
}) {
  const t = useTranslations("reviews");
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const valid = reason.trim().length >= 5 && reason.trim().length <= 500;
  const close = () => {
    setReason("");
    setProblem(null);
    onClose();
  };
  const reject = useServiceMutation({
    mutationFn: rejectApplicant,
    invalidate: [reviewKey(role)],
    onSuccess: () => {
      toast.success(t("rejected", { name: item ? titleOf(item) : "" }));
      close();
    },
    onError: (error) => setProblem(problemOf(error, t)),
  });
  return (
    <AlertDialog open={!!item} onOpenChange={(open) => !open && !reject.isPending && close()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("rejectTitle")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("rejectBody", { name: item ? titleOf(item) : "" })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="reject-reason">{t("reason")}</Label>
          <Textarea
            id="reject-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            rows={4}
            disabled={reject.isPending}
          />
          <p className="text-muted-foreground text-xs">{t("reasonHint")}</p>
        </div>
        {problem && <InlineAlert tone="danger">{problem}</InlineAlert>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={reject.isPending}>{t("cancel")}</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={!valid || reject.isPending}
            onClick={() =>
              item && (setProblem(null), reject.mutate({ userId: item.userId, reason }))
            }
          >
            {reject.isPending ? t("working") : t("reject")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
