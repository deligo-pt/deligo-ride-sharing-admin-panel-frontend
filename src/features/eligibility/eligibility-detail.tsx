"use client";

import { useId, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CircleGauge,
  ClipboardList,
  History,
  RefreshCw,
  UserRound,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Pagination } from "@/components/data/pagination";
import { KeyValueGrid, Timeline, type TimelineItem } from "@/components/detail/detail-parts";
import { BackLink, DetailPage, DetailSection } from "@/components/detail/food-detail";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { DetailSkeleton, EmptyState, ErrorState } from "@/components/feedback/states";
import { usePermission } from "@/components/session/permissions";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { driversQuery } from "@/features/people/queries";
import { useServiceMutation } from "@/hooks/queries/use-service-mutation";
import { Link } from "@/i18n/navigation";
import { isServiceError } from "@/lib/service-error";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import {
  AUDIT_ACTIONS,
  DISPATCH_ACTIONS,
  getDriverEligibility,
  HISTORY_TRIGGERS,
  humanizeCode,
  isAuditAction,
  isDispatchAction,
  isHistoryTrigger,
  isReasonScope,
  listEligibilityAudit,
  listEligibilityHistory,
  RECHECK_NOTE_MAX,
  recheckEligibility,
  recheckNoteProblem,
  type AppliedOverride,
  type DriverEligibility,
  type EligibilityAuditEntry,
  type EligibilityReason,
} from "@/services/eligibility";
import { ComplianceSection } from "./compliance-section";
import { useReasonLabel, VerdictBadge, weightDot, WeightTag } from "./eligibility-parts";
import { OverridesSection } from "./overrides-section";
import { eligibilityKey } from "./queries";

const LIST = "/drivers/eligibility" as const;

/**
 * Why one driver can or can't take rides (module 4 plan MA4, module 8 plan EA2):
 * the verdict with every reason grouped by area, blocks in force, the compliance values DeliGo recorded, admin decisions, and
 * what happened when. `id` is the driver PROFILE id, not the user id.
 */
export function EligibilityDetail({ id }: { id: string }) {
  const t = useTranslations("eligibility.detail");
  const tList = useTranslations("eligibility");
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
  const yesNo = (v: boolean | null) => (v === null ? "—" : t(v ? "facts.yes" : "facts.no"));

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
      <DetailSection title={t("verdict.title")} icon={CircleGauge}>
        <div className="flex flex-col gap-4">
          <InlineAlert tone={verdictTone(data)}>{t(`verdict.${verdictText(data)}`)}</InlineAlert>
          <Applied items={data.applied} />
          <KeyValueGrid
            items={[
              { label: t("facts.now"), value: t(data.eligible ? "facts.yes" : "facts.no") },
              { label: t("facts.qualified"), value: yesNo(data.qualified) },
              {
                label: t("facts.online"),
                value:
                  data.online === null
                    ? "—"
                    : t(data.online ? "facts.online_on" : "facts.online_off"),
              },
              {
                label: t("facts.checked"),
                value: data.calculatedAt ? format.dateTime(data.calculatedAt) : "—",
              },
            ]}
          />
          {data.reasons.length > 0 ? (
            <GroupedReasons items={data.reasons} />
          ) : (
            !data.eligible && (
              <p className="text-sm text-muted-foreground">{tList("reasonsMissing")}</p>
            )
          )}
          {data.warnings.length > 0 && <Warnings items={data.warnings} />}
        </div>
      </DetailSection>

      <ComplianceSection id={id} name={name} compliance={data.compliance} />

      <OverridesSection id={id} name={name} data={data} />

      <HistorySection id={id} />
      <AuditSection id={id} />
    </DetailPage>
  );
}

/** Reasons under their area, the area with the heaviest reason first (the list is sorted so). */
function GroupedReasons({ items }: { items: EligibilityReason[] }) {
  const tArea = useTranslations("eligibility.scope");
  const tDetail = useTranslations("eligibility.detail");
  const groups: { scope: string; items: EligibilityReason[] }[] = [];
  for (const r of items) {
    const group = groups.find((g) => g.scope === r.scope);
    if (group) group.items.push(r);
    else groups.push({ scope: r.scope, items: [r] });
  }
  // Old-style answers have no areas: one plain list.
  if (groups.length === 1 && !groups[0]?.scope) return <WeightedList items={items} />;
  return (
    <div className="flex flex-col gap-3">
      {groups.map((g) => (
        <section key={g.scope || "-"} className="flex flex-col gap-1.5">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {isReasonScope(g.scope)
              ? tArea(g.scope)
              : g.scope
                ? humanizeCode(g.scope)
                : tDetail("otherArea")}
          </h3>
          <WeightedList items={g.items} />
        </section>
      ))}
    </div>
  );
}

/** Each reason with its weight ("Stops rides" / "Needs review") and what it means. */
function WeightedList({ items }: { items: EligibilityReason[] }) {
  const label = useReasonLabel();
  return (
    <ul className="flex flex-col divide-y rounded-lg border">
      {items.map((r) => (
        <li key={r.code || r.message} className="flex gap-3 p-3">
          <span
            aria-hidden
            className={cn("mt-1.5 size-2 shrink-0 rounded-full", weightDot(r.severity))}
          />
          <span className="flex min-w-0 flex-wrap items-center gap-2 text-sm font-medium">
            {label(r)}
            <WeightTag severity={r.severity} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Gaps that don't stop rides: apart from the reasons, in grey. */
function Warnings({ items }: { items: EligibilityReason[] }) {
  const t = useTranslations("eligibility.detail");
  const label = useReasonLabel();
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-dashed bg-muted/40 p-3">
      <span className="text-sm font-medium">{t("warnings")}</span>
      <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
        {items.map((w) => (
          <li key={w.code || w.message} className="flex gap-2">
            <span
              aria-hidden
              className="mt-2 size-1.5 shrink-0 rounded-full bg-muted-foreground/50"
            />
            {label(w)}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A block or exception that changes this verdict now: why, and until when. */
function Applied({ items }: { items: AppliedOverride[] }) {
  const t = useTranslations("eligibility.detail.applied");
  const format = useFormat();
  const label = useReasonLabel();
  if (!items.length) return null;
  return (
    <div className="flex flex-col gap-2">
      {items.map((o, i) => {
        const block = o.kind !== "EXEMPTION";
        const until = o.expiresAt
          ? t("until", { date: format.dateTime(o.expiresAt) })
          : t(block ? "noEndBlock" : "noEnd");
        return (
          <InlineAlert key={o.id || i} tone={block ? "danger" : "info"}>
            <div className="flex flex-col gap-0.5">
              <span className="font-medium">
                {block
                  ? t("block")
                  : t("exemption", {
                      codes: o.reasonCodes.map((code) => label({ code, message: "" })).join(", "),
                    })}
              </span>
              {o.reason && <span>{t("reason", { reason: o.reason })}</span>}
              <span>{until}</span>
            </div>
          </InlineAlert>
        );
      })}
    </div>
  );
}

/** Only an explicit `eligible: true` reads as able to drive. */
const verdictText = (d: Pick<DriverEligibility, "eligible" | "status">) =>
  d.eligible
    ? "yes"
    : d.status === "TEMPORARILY_BLOCKED"
      ? "blocked"
      : d.status === "ELIGIBILITY_REVIEW"
        ? "review"
        : "no";
const verdictTone = (d: Pick<DriverEligibility, "eligible" | "status">) =>
  d.eligible ? "success" : d.status === "ELIGIBILITY_REVIEW" ? "warning" : "danger";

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

/** Green for eligible, amber for review, red for the rest; grey when the row doesn't say. */
const statusTone = (status: string, eligible: boolean | null): TimelineItem["tone"] =>
  eligible === true || status === "ELIGIBLE"
    ? eligible === false
      ? "danger"
      : "success"
    : status === "ELIGIBILITY_REVIEW"
      ? "warning"
      : status || eligible === false
        ? "danger"
        : "default";

/** "Not eligible → Needs review", each as its badge. */
function StatusStep({ from, to, eligible }: { from: string; to: string; eligible?: boolean }) {
  const toBadge = <VerdictBadge value={{ status: to, eligible: eligible ?? to === "ELIGIBLE" }} />;
  // The reasons can change while the status stays: then only the status.
  if (!from || from === to) return toBadge;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <VerdictBadge value={{ status: from, eligible: from === "ELIGIBLE" }} />
      <ArrowRight aria-hidden className="size-3.5 text-muted-foreground" />
      {toBadge}
    </span>
  );
}

function useTriggerLabel() {
  const t = useTranslations("eligibility.trigger");
  return (code: string) => (isHistoryTrigger(code) ? t(code) : humanizeCode(code));
}

function HistorySection({ id }: { id: string }) {
  const t = useTranslations("eligibility.detail.history");
  const label = useReasonLabel();
  const cause = useTriggerLabel();
  const [page, setPage] = useState(1);
  const [trigger, setTrigger] = useState<string>(ALL);
  const query = useQuery({
    queryKey: [...eligibilityKey, "history", id, trigger, page],
    queryFn: () => listEligibilityHistory(id, page, trigger === ALL ? undefined : trigger),
    placeholderData: keepPreviousData,
  });
  const items = (query.data?.items ?? []).map((h, i): TimelineItem => {
    const eligible = h.eligible ?? (h.status ? h.status === "ELIGIBLE" : null);
    return {
      id: h.id || `${page}-${i}`,
      at: h.at ?? "",
      tone: statusTone(h.status, eligible),
      title:
        eligible === null && !h.status ? (
          t("changed")
        ) : (
          <StatusStep from={h.previousStatus} to={h.status} eligible={eligible ?? undefined} />
        ),
      description:
        [h.trigger && cause(h.trigger), h.reasons.map(label).join(" · ")]
          .filter(Boolean)
          .join(" — ") || undefined,
    };
  });
  return (
    <DetailSection title={t("title")} icon={History}>
      <div className="flex flex-col gap-4">
        <Select
          value={trigger}
          onValueChange={(next) => {
            setTrigger(next);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-80" aria-label={t("filter")}>
            <span className="text-muted-foreground">{t("filter")}:</span>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("all")}</SelectItem>
            {HISTORY_TRIGGERS.map((code) => (
              <SelectItem key={code} value={code}>
                {cause(code)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <PagedTimeline
          query={query}
          items={items}
          empty={t(trigger === ALL ? "empty" : "noMatch")}
          page={page}
          onPage={setPage}
        />
      </div>
    </DetailSection>
  );
}

/** One activity row in our words: a status change as "from → to · cause", never the server's sentence. */
function useAuditItem() {
  const t = useTranslations("eligibility.detail.audit");
  const cause = useTriggerLabel();
  return (a: EligibilityAuditEntry, key: string): TimelineItem => {
    const step = !!a.to;
    const lines = [
      step ? null : a.reason,
      a.note,
      a.action === "PRE_DISPATCH_REJECTED" && a.rideId
        ? t("ride", { id: a.rideId.slice(0, 8) })
        : null,
      a.action === "ELIGIBILITY_RESTORED" ? t("notOnline") : null,
    ].filter(Boolean);
    return {
      id: a.id || key,
      at: a.at ?? "",
      by: a.by || (a.system ? t("bySystem") : undefined),
      tone:
        a.action === "PRE_DISPATCH_REJECTED"
          ? "danger"
          : isDispatchAction(a.action)
            ? statusTone(a.to, null)
            : "default",
      title: (
        <span className="inline-flex flex-wrap items-center gap-2">
          {isAuditAction(a.action) ? t(`action.${a.action}`) : humanizeCode(a.action)}
          {step && <StatusStep from={a.from} to={a.to} />}
        </span>
      ),
      description:
        [step && a.trigger ? cause(a.trigger) : null, ...lines].filter(Boolean).join(" · ") ||
        undefined,
    };
  };
}

const ALL = "ALL";

/** The activity log, and the system's dispatch events on their own tab (module 8 Part 10). */
function AuditSection({ id }: { id: string }) {
  const t = useTranslations("eligibility.detail.audit");
  return (
    <DetailSection title={t("title")} icon={ClipboardList}>
      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">{t("tabAll")}</TabsTrigger>
          <TabsTrigger value="dispatch">{t("tabDispatch")}</TabsTrigger>
        </TabsList>
        <TabsContent value="all" className="pt-3">
          <AllActivity id={id} />
        </TabsContent>
        <TabsContent value="dispatch" className="pt-3">
          <DispatchActivity id={id} />
        </TabsContent>
      </Tabs>
    </DetailSection>
  );
}

function AllActivity({ id }: { id: string }) {
  const t = useTranslations("eligibility.detail.audit");
  const item = useAuditItem();
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<string>(ALL);
  const query = useQuery({
    queryKey: [...eligibilityKey, "audit", id, action, page],
    queryFn: () => listEligibilityAudit(id, page, action === ALL ? undefined : action),
    placeholderData: keepPreviousData,
  });
  const items = (query.data?.items ?? []).map((a, i) => item(a, `${page}-${i}`));
  return (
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
  );
}

/** Each of the four dispatch events (they are rare: the latest 50 of each), newest first. */
const DISPATCH_EACH = 50;

function DispatchActivity({ id }: { id: string }) {
  const t = useTranslations("eligibility.detail.audit");
  const item = useAuditItem();
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: [...eligibilityKey, "dispatch", id],
    queryFn: async () => {
      const parts = await Promise.all(
        DISPATCH_ACTIONS.map((a) => listEligibilityAudit(id, 1, a, DISPATCH_EACH)),
      );
      const rows = parts
        .flatMap((p) => p.items)
        .sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));
      return { rows, total: rows.length };
    },
  });
  const rows = query.data?.rows ?? [];
  const items = rows.slice((page - 1) * PAGE, page * PAGE).map((a, i) => item(a, `${page}-${i}`));
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">{t("dispatchBody")}</p>
      <PagedTimeline
        query={{ ...query, isPlaceholderData: false }}
        items={items}
        empty={t("dispatchEmpty")}
        page={page}
        onPage={setPage}
      />
    </div>
  );
}

/** "Recheck now": the API works the verdict out again. Changes no document or decision. */
function Recheck({ id, name }: { id: string; name: string }) {
  const t = useTranslations("eligibility.detail.recheck");
  const tAll = useTranslations();
  const allowed = usePermission();
  const fieldId = useId();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const mutation = useServiceMutation({
    mutationFn: (text: string) => recheckEligibility(id, text),
    invalidate: [eligibilityKey],
    onSuccess: (result) => {
      toast.success(t(result.eligible ? "doneYes" : "doneNo", { name }));
      setOpen(false);
    },
  });
  if (!allowed("drivers", "edit") && !allowed("drivers", "approve")) return null;
  const start = () => {
    setNote("");
    mutation.reset();
    setOpen(true);
  };
  const code = isServiceError(mutation.error) ? mutation.error.code : "UNKNOWN";
  const problem = recheckNoteProblem(note);
  return (
    <>
      <Button onClick={start}>
        <RefreshCw aria-hidden />
        {t("button")}
      </Button>
      <AlertDialog open={open} onOpenChange={(next) => !mutation.isPending && setOpen(next)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("title", { name })}</AlertDialogTitle>
            <AlertDialogDescription>{t("body")}</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={fieldId}>{t("note")}</Label>
            <Textarea
              id={fieldId}
              rows={2}
              maxLength={RECHECK_NOTE_MAX}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={mutation.isPending}
              aria-invalid={problem === "short" || undefined}
            />
            <p
              className={cn(
                "text-xs",
                problem === "short" ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {t(problem === "short" ? "noteShort" : "noteHint")}
            </p>
          </div>
          {mutation.isError && (
            <InlineAlert tone="danger">{tAll(`feedback.errors.${code}`)}</InlineAlert>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={mutation.isPending}>
              {tAll("common.cancel")}
            </AlertDialogCancel>
            <Button
              onClick={() => mutation.mutate(note.trim())}
              disabled={mutation.isPending || !!problem}
            >
              {mutation.isPending ? tAll("dialogs.working") : t("button")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
