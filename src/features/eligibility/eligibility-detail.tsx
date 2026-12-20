"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CircleGauge, ClipboardList, History, RefreshCw, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Pagination } from "@/components/data/pagination";
import { Timeline, type TimelineItem } from "@/components/detail/detail-parts";
import { BackLink, DetailPage, DetailSection } from "@/components/detail/food-detail";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { DetailSkeleton, EmptyState, ErrorState } from "@/components/feedback/states";
import { usePermission } from "@/components/session/permissions";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { driversQuery } from "@/features/people/queries";
import { ReasonDialog } from "@/features/reviews/reason-dialog";
import { useReviewProblem, type ReviewProblem } from "@/features/reviews/review-problem";
import { useServiceMutation } from "@/hooks/queries/use-service-mutation";
import { Link } from "@/i18n/navigation";
import { isServiceError } from "@/lib/service-error";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import {
  AUDIT_ACTIONS,
  getDriverEligibility,
  humanizeCode,
  isAuditAction,
  listEligibilityAudit,
  listEligibilityHistory,
  recheckEligibility,
} from "@/services/eligibility";
import { ComplianceSection } from "./compliance-section";
import { Reasons, useReasonLabel, VerdictBadge } from "./eligibility-parts";
import { OverridesSection } from "./overrides-section";
import { eligibilityKey } from "./queries";

const LIST = "/drivers/eligibility" as const;

/**
 * Why one driver can or can't take rides (module 4 plan MA4): the verdict with
 * every reason, the compliance values DeliGo recorded, admin decisions, and
 * what happened when. `id` is the driver PROFILE id, not the user id.
 */
export function EligibilityDetail({ id }: { id: string }) {
  const t = useTranslations("eligibility.detail");
  const format = useFormat();
  const query = useQuery({
    queryKey: [...eligibilityKey, "detail", id],
    queryFn: () => getDriverEligibility(id),
  });
  const data = query.data;
  // The account list fills in the name and the link when the API leaves them out.
  const accounts = useQuery({ ...driversQuery, enabled: !!data && (!data.userId || !data.name) });

  if (query.isPending) return <DetailSkeleton />;
  if (!data)
    return (
      <div className="flex flex-col gap-4">
        <BackLink href={LIST} label={t("back")} />
        {isServiceError(query.error) && query.error.code === "NOT_FOUND" ? (
          <EmptyState title={t("notFound")} description={t("notFoundBody")} />
        ) : (
          <ErrorState
            error={query.error}
            title={t("loadFailed")}
            onRetry={() => void query.refetch()}
          />
        )}
      </div>
    );

  const account = accounts.data?.find((u) => u.driver?.profileId === id);
  const userId = data.userId || account?.id;
  const email = data.email || account?.email || "";
  const phone = data.phone || account?.phone || "";
  const name = data.name || account?.name || email || t("driver");

  return (
    <DetailPage
      back={{ href: LIST, label: t("back") }}
      title={name}
      avatarText={name}
      lines={[email !== name ? email : null, phone !== name ? phone : null]}
      badges={<VerdictBadge value={data} />}
      actions={
        <>
          {userId && (
            <Button asChild variant="outline">
              <Link href={`/drivers/${encodeURIComponent(userId)}`}>
                <UserRound aria-hidden />
                {t("openDriver")}
              </Link>
            </Button>
          )}
          <Recheck id={id} name={name} />
        </>
      }
    >
      <DetailSection
        title={t("verdict.title")}
        icon={CircleGauge}
        aside={
          data.calculatedAt && (
            <span className="text-xs text-muted-foreground max-sm:hidden">
              {t("verdict.checked", { date: format.dateTime(data.calculatedAt) })}
            </span>
          )
        }
      >
        <div className="flex flex-col gap-4">
          <InlineAlert tone={data.eligible ? "success" : "warning"}>
            {t(data.eligible ? "verdict.yes" : "verdict.no")}
          </InlineAlert>
          {(!data.eligible || data.reasons.length > 0) && <Reasons value={data} />}
          {data.calculatedAt && (
            <p className="text-xs text-muted-foreground sm:hidden">
              {t("verdict.checked", { date: format.dateTime(data.calculatedAt) })}
            </p>
          )}
        </div>
      </DetailSection>

      <ComplianceSection id={id} name={name} compliance={data.compliance} />

      <OverridesSection id={id} name={name} data={data} />

      <HistorySection id={id} />
      <AuditSection id={id} />
    </DetailPage>
  );
}

const PAGE = 10;

/** Loading, error, rows and pages: the same for history and audit. */
function PagedTimeline({
  query,
  items,
  empty,
  page,
  onPage,
}: {
  query: {
    isPending: boolean;
    isError: boolean;
    isPlaceholderData: boolean;
    data?: { total: number };
    refetch: () => unknown;
  };
  items: TimelineItem[];
  empty: string;
  page: number;
  onPage: (page: number) => void;
}) {
  const t = useTranslations("eligibility.detail");
  if (query.isPending) return <Skeleton className="h-24 w-full" />;
  if (query.isError)
    return (
      <InlineAlert tone="danger">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>{t("partFailed")}</span>
          <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
            {t("retry")}
          </Button>
        </div>
      </InlineAlert>
    );
  const total = query.data?.total ?? 0;
  return (
    <div className={cn("flex flex-col gap-4", query.isPlaceholderData && "opacity-60")}>
      {/* The dots sit on the line, left of the list: keep them inside the card. */}
      <div className="pl-1.5">
        <Timeline items={items} emptyLabel={empty} />
      </div>
      {total > PAGE && (
        <Pagination page={page} pageSize={PAGE} total={total} onPageChange={onPage} />
      )}
    </div>
  );
}

function HistorySection({ id }: { id: string }) {
  const t = useTranslations("eligibility.detail.history");
  const label = useReasonLabel();
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: [...eligibilityKey, "history", id, page],
    queryFn: () => listEligibilityHistory(id, page),
    placeholderData: keepPreviousData,
  });
  const items = (query.data?.items ?? []).map((h, i): TimelineItem => {
    const eligible = h.eligible ?? (h.status ? h.status === "ELIGIBLE" : null);
    return {
      id: h.id || `${page}-${i}`,
      at: h.at ?? "",
      tone: eligible === null ? "default" : eligible ? "success" : "danger",
      title: eligible === null ? t("changed") : <VerdictBadge value={{ ...h, eligible }} />,
      description: h.reasons.length ? h.reasons.map(label).join(" · ") : undefined,
    };
  });
  return (
    <DetailSection title={t("title")} icon={History}>
      <PagedTimeline query={query} items={items} empty={t("empty")} page={page} onPage={setPage} />
    </DetailSection>
  );
}

const ALL = "ALL";

function AuditSection({ id }: { id: string }) {
  const t = useTranslations("eligibility.detail.audit");
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<string>(ALL);
  const query = useQuery({
    queryKey: [...eligibilityKey, "audit", id, action, page],
    queryFn: () => listEligibilityAudit(id, page, action === ALL ? undefined : action),
    placeholderData: keepPreviousData,
  });
  const items = (query.data?.items ?? []).map((a, i): TimelineItem => ({
    id: a.id || `${page}-${i}`,
    at: a.at ?? "",
    by: a.by || undefined,
    title: isAuditAction(a.action) ? t(`action.${a.action}`) : humanizeCode(a.action),
    description: [a.reason, a.note].filter(Boolean).join(" · ") || undefined,
  }));
  return (
    <DetailSection title={t("title")} icon={ClipboardList}>
      <div className="flex flex-col gap-4">
        <Select
          value={action}
          onValueChange={(next) => {
            setAction(next);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-72" aria-label={t("filter")}>
            <span className="text-muted-foreground">{t("filter")}:</span>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("all")}</SelectItem>
            {AUDIT_ACTIONS.map((a) => (
              <SelectItem key={a} value={a}>
                {t(`action.${a}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <PagedTimeline
          query={query}
          items={items}
          empty={t(action === ALL ? "empty" : "noMatch")}
          page={page}
          onPage={setPage}
        />
      </div>
    </DetailSection>
  );
}

/** "Recheck now": the API works the verdict out again. Changes no document or decision. */
function Recheck({ id, name }: { id: string; name: string }) {
  const t = useTranslations("eligibility.detail.recheck");
  const allowed = usePermission();
  const problemOf = useReviewProblem();
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<ReviewProblem | null>(null);
  const close = () => {
    setOpen(false);
    setProblem(null);
  };
  const mutation = useServiceMutation({
    mutationFn: (note: string) => recheckEligibility(id, note),
    invalidate: [eligibilityKey],
    onSuccess: (result) => {
      toast.success(t(result.eligible ? "doneYes" : "doneNo", { name }));
      close();
    },
    onError: (error) => setProblem(problemOf(error)),
  });
  if (!allowed("drivers", "edit") && !allowed("drivers", "approve")) return null;
  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={mutation.isPending}>
        <RefreshCw aria-hidden />
        {t("button")}
      </Button>
      {open && (
        <ReasonDialog
          open
          title={t("title", { name })}
          description={t("body")}
          confirmLabel={t("button")}
          withNote
          noteText={{ label: t("note"), hint: t("noteHint") }}
          pending={mutation.isPending}
          problem={problem}
          onConfirm={({ note }) => {
            setProblem(null);
            mutation.mutate(note);
          }}
          onClose={close}
        />
      )}
    </>
  );
}
