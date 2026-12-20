"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, ExternalLink, FileText, Handshake, History, LogOut, Unlink } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { KeyValueGrid, Timeline, type TimelineItem } from "@/components/detail/detail-parts";
import { BackLink, DetailPage, DetailSection } from "@/components/detail/food-detail";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { DetailSkeleton, EmptyState, ErrorState, NoAccess } from "@/components/feedback/states";
import { usePermission } from "@/components/session/permissions";
import { Button } from "@/components/ui/button";
import { eligibilityKey } from "@/features/eligibility/queries";
import { fleetHref } from "@/features/people/fleet-data";
import { ReasonDialog } from "@/features/reviews/reason-dialog";
import { useReviewProblem, type ReviewProblem } from "@/features/reviews/review-problem";
import { useServiceMutation } from "@/hooks/queries/use-service-mutation";
import { Link } from "@/i18n/navigation";
import { isServiceError } from "@/lib/service-error";
import { useFormat } from "@/lib/use-format";
import {
  canDecide,
  decideAssociation,
  getAssociation,
  isAssociationEvent,
  type AssociationDecision,
  type AssociationDetail as Detail,
} from "@/services/associations";
import { humanizeCode } from "@/services/eligibility";
import { AssociationBadge, FleetBlockedBadge, useContractStatus } from "./association-parts";
import { associationsHref, associationsKey } from "./queries";

const LIST = "/drivers/associations" as const;

/**
 * One driver–fleet association (module 5 plan OA2): who, the contract, the
 * dates, and what happened. An admin can suspend or end it; confirming,
 * refusing, reinstating and the contract belong to the fleet (the API has no
 * admin route for them).
 */
export function AssociationDetail({ id }: { id: string }) {
  const t = useTranslations("associations.detail");
  const tList = useTranslations("associations");
  const format = useFormat();
  const allowed = usePermission();
  const query = useQuery({
    queryKey: [...associationsKey, "detail", id],
    queryFn: () => getAssociation(id),
  });
  const a = query.data;

  if (query.isPending) return <DetailSkeleton />;
  if (!a) {
    const code = isServiceError(query.error) ? query.error.code : null;
    return (
      <div className="flex flex-col gap-4">
        <BackLink href={LIST} label={t("back")} />
        {code === "NOT_FOUND" ? (
          <EmptyState title={t("notFound")} description={t("notFoundBody")} />
        ) : code === "FORBIDDEN" ? (
          <NoAccess />
        ) : (
          <ErrorState
            error={query.error}
            title={t("loadFailed")}
            onRetry={() => void query.refetch()}
          />
        )}
      </div>
    );
  }

  const when = (value: string | null) => (value ? format.dateTime(value) : "");
  const party = (value: string) =>
    value === "OPERATOR" || value === "DRIVER" ? tList(`startedBy.${value}`) : humanizeCode(value);
  const driver = a.driver.name || a.driver.email || a.driver.profileId;
  const fleet = a.fleet.name || a.fleet.id;
  const end = a.termination;

  return (
    <DetailPage
      back={{ href: LIST, label: t("back") }}
      title={driver}
      avatarText={driver}
      lines={[fleet, a.driver.email !== driver ? a.driver.email : null]}
      badges={
        <>
          <AssociationBadge status={a.status} />
          <FleetBlockedBadge value={a} />
        </>
      }
      notice={
        !a.fleetOperational && <InlineAlert tone="warning">{tList("fleetBlockedHint")}</InlineAlert>
      }
      // Nothing to decide: no actions, so no empty bar.
      actions={
        allowed("drivers", "suspend") &&
        canDecide("terminate", a.status) && <Decisions a={a} driver={driver} fleet={fleet} />
      }
    >
      <DetailSection title={t("link.title")} icon={Handshake}>
        <div className="flex flex-col gap-5">
          <KeyValueGrid
            columns={3}
            items={[
              {
                label: tList("col.driver"),
                value: a.driver.userId ? (
                  <Link
                    href={`/drivers/${encodeURIComponent(a.driver.userId)}`}
                    className="text-primary hover:underline"
                  >
                    {driver}
                  </Link>
                ) : (
                  driver
                ),
              },
              {
                label: tList("col.fleet"),
                value: a.fleet.userId ? (
                  <Link href={fleetHref(a.fleet.userId)} className="text-primary hover:underline">
                    {fleet}
                  </Link>
                ) : (
                  fleet
                ),
              },
              { label: t("link.city"), value: a.fleet.city },
              { label: tList("col.startedBy"), value: party(a.initiatedBy) },
              { label: t("link.requested"), value: when(a.requestedAt) },
              { label: t("link.consent"), value: when(a.driverConsentAt) },
              { label: t("link.approved"), value: when(a.fleetApprovedAt) },
              { label: t("link.activated"), value: when(a.activatedAt) },
            ]}
          />
          <div className="flex flex-wrap gap-2">
            {a.driver.profileId && (
              <Button asChild size="sm" variant="outline">
                <Link href={associationsHref({ driverProfileId: a.driver.profileId })}>
                  {t("link.allOfDriver")}
                </Link>
              </Button>
            )}
            {a.fleet.id && (
              <Button asChild size="sm" variant="outline">
                <Link href={associationsHref({ operatorId: a.fleet.id })}>
                  {t("link.allOfFleet")}
                </Link>
              </Button>
            )}
          </div>
        </div>
      </DetailSection>

      {a.status === "SUSPENDED" && (
        <DetailSection title={t("suspension.title")} icon={Ban}>
          <KeyValueGrid
            items={[
              { label: t("suspension.at"), value: when(a.suspension.at) },
              { label: t("reason"), value: a.suspension.reason },
            ]}
          />
        </DetailSection>
      )}
      {a.status === "REJECTED" && (
        <DetailSection title={t("rejection.title")} icon={Ban}>
          <KeyValueGrid
            items={[
              { label: t("rejection.at"), value: when(a.rejection.at) },
              { label: t("reason"), value: a.rejection.reason },
            ]}
          />
        </DetailSection>
      )}
      {(end.requestedAt || end.endedAt) && (
        <DetailSection title={t("end.title")} icon={LogOut}>
          <KeyValueGrid
            items={[
              ...(end.endedAt
                ? [
                    { label: t("end.at"), value: when(end.endedAt) },
                    { label: t("end.reason"), value: end.reason },
                  ]
                : []),
              ...(end.requestedAt
                ? [
                    {
                      label: t("end.requested"),
                      value: `${party(end.requestedBy)} · ${when(end.requestedAt)}`,
                    },
                    { label: t("end.requestReason"), value: end.requestReason },
                  ]
                : []),
              ...(end.declinedAt
                ? [
                    { label: t("end.declined"), value: when(end.declinedAt) },
                    { label: t("end.declinedReason"), value: end.declinedReason },
                  ]
                : []),
            ]}
          />
        </DetailSection>
      )}

      <ContractSection contract={a.contract} />
      <HistorySection history={a.history} />
    </DetailPage>
  );
}

const CONTRACT_TYPES = ["SERVICE_PROVISION", "EMPLOYMENT", "PARTNERSHIP", "OTHER"] as const;

function ContractSection({ contract: c }: { contract: Detail["contract"] }) {
  const t = useTranslations("associations.detail.contract");
  const format = useFormat();
  const status = useContractStatus();
  const type = CONTRACT_TYPES.find((x) => x === c.type);
  return (
    <DetailSection title={t("title")} icon={FileText}>
      <div className="flex flex-col gap-5">
        <KeyValueGrid
          columns={3}
          items={[
            { label: t("status"), value: status(c.status) },
            { label: t("type"), value: type ? t(`types.${type}`) : humanizeCode(c.type) },
            { label: t("reference"), value: c.reference },
            { label: t("start"), value: c.startDate ? format.date(c.startDate) : "" },
            { label: t("end"), value: c.endDate ? format.date(c.endDate) : t("noEnd") },
            { label: t("signed"), value: c.signedAt ? format.dateTime(c.signedAt) : "" },
            { label: t("version"), value: c.version === null ? "" : String(c.version) },
          ]}
        />
        {c.documentUrl ? (
          <div>
            <Button asChild size="sm" variant="outline">
              <a href={c.documentUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink aria-hidden />
                {t("open")}
              </a>
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{t("noFile")}</p>
        )}
      </div>
    </DetailSection>
  );
}

const TONE: Record<string, TimelineItem["tone"]> = {
  CONFIRMED: "success",
  REINSTATED: "success",
  SUSPENDED: "warning",
  TERMINATION_REQUESTED: "warning",
  REJECTED: "danger",
  TERMINATED: "danger",
};

function HistorySection({ history }: { history: Detail["history"] }) {
  const t = useTranslations("associations.detail.history");
  return (
    <DetailSection title={t("title")} icon={History}>
      {/* The dots sit on the line, left of the list: keep them inside the card. */}
      <div className="pl-1.5">
        <Timeline
          emptyLabel={t("empty")}
          items={history.map((h, i) => ({
            id: h.id || String(i),
            at: h.at ?? "",
            title: isAssociationEvent(h.action)
              ? t(`event.${h.action}`)
              : humanizeCode(h.action) || t("changed"),
            by: h.forcedByAdmin ? t("admin", { name: h.by || "DeliGo" }) : h.by || undefined,
            description: h.reason || undefined,
            tone: TONE[h.action],
          }))}
        />
      </div>
    </DetailSection>
  );
}

/** Suspend and End. Suspending is possible from fewer statuses than ending. */
function Decisions({ a, driver, fleet }: { a: Detail; driver: string; fleet: string }) {
  const t = useTranslations("associations.detail.decide");
  const problemOf = useReviewProblem();
  const [open, setOpen] = useState<AssociationDecision | null>(null);
  const [problem, setProblem] = useState<ReviewProblem | null>(null);
  const queryClient = useQueryClient();
  const close = () => {
    setOpen(null);
    setProblem(null);
  };
  const mutation = useServiceMutation({
    mutationFn: (v: { decision: AssociationDecision; reason: string }) =>
      decideAssociation(a.id, v.decision, v.reason),
    // Without an active fleet the driver can't take rides.
    invalidate: [associationsKey, eligibilityKey],
    onSuccess: (_, v) => {
      toast.success(t(`${v.decision}.done`, { driver, fleet }));
      close();
    },
    onError: (error) => {
      const p = problemOf(error);
      if (!p.reload) return setProblem(p);
      // The fleet or the driver changed it meanwhile: show what it is now.
      void queryClient.invalidateQueries({ queryKey: associationsKey });
      toast.error(t("changed"));
      close();
    },
  });
  return (
    <>
      {canDecide("suspend", a.status) && (
        <Button variant="warning" onClick={() => setOpen("suspend")}>
          <Ban aria-hidden />
          {t("suspend.button")}
        </Button>
      )}
      {canDecide("terminate", a.status) && (
        <Button variant="destructive" onClick={() => setOpen("terminate")}>
          <Unlink aria-hidden />
          {t("terminate.button")}
        </Button>
      )}
      {open && (
        <ReasonDialog
          open
          title={t(`${open}.title`, { driver, fleet })}
          description={t(`${open}.body`)}
          confirmLabel={t(`${open}.button`)}
          tone={open === "suspend" ? "warning" : "destructive"}
          needsReason
          reasonHint={t("reasonHint")}
          warning={t("effects")}
          pending={mutation.isPending}
          problem={problem}
          onConfirm={({ reason }) => {
            setProblem(null);
            mutation.mutate({ decision: open, reason });
          }}
          onClose={close}
        />
      )}
    </>
  );
}
