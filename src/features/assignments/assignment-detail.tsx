"use client";

import { useQuery } from "@tanstack/react-query";
import { Car, History, Link2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { KeyValueGrid, Timeline, type TimelineItem } from "@/components/detail/detail-parts";
import { BackLink, DetailPage, DetailSection } from "@/components/detail/food-detail";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { DetailSkeleton, EmptyState, ErrorState, NoAccess } from "@/components/feedback/states";
import { associationsHref } from "@/features/associations/queries";
import { eligibilityHref } from "@/features/eligibility/queries";
import { fleetHref } from "@/features/people/fleet-data";
import { Link } from "@/i18n/navigation";
import { isServiceError } from "@/lib/service-error";
import { useFormat } from "@/lib/use-format";
import {
  ASSIGNMENT_EVENTS,
  getAssignment,
  problemPlace,
  type AssignmentDetail as Detail,
  type AssignmentProblem,
} from "@/services/assignments";
import { humanizeCode } from "@/services/eligibility";
import { AssignmentBadges, useProblemText } from "./assignment-parts";
import { assignmentHref, assignmentsKey } from "./queries";

const LIST = "/vehicles/assignments" as const;
const linkClass = "text-primary hover:underline";

/**
 * One driver–vehicle assignment (module 7 plan AA2), read only: the pair, its
 * fleet, what stops it, the chain and the history. The fleet manages it.
 */
export function AssignmentDetail({ id }: { id: string }) {
  const t = useTranslations("assignments.detail");
  const tList = useTranslations("assignments");
  const format = useFormat();
  const query = useQuery({
    queryKey: [...assignmentsKey, "detail", id],
    queryFn: () => getAssignment(id),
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
            title={tList("loadFailed")}
            onRetry={() => void query.refetch()}
          />
        )}
      </div>
    );
  }

  const day = (iso: string | null) => (iso ? format.date(iso) : "");
  const driver = a.driver.name || a.driver.email || t("title");
  const vehicle = [a.vehicle.make, a.vehicle.model].filter(Boolean).join(" ");
  const fleet = a.fleet.name || a.fleet.id;
  const reason = (a.suspension ?? a.ending)?.reason;
  const note = (["SUSPENDED", "TERMINATED", "REPLACED"] as const).find((x) => x === a.status);

  return (
    <DetailPage
      back={{ href: LIST, label: t("back") }}
      title={driver}
      avatarText={driver}
      lines={[[vehicle, a.vehicle.plate].filter(Boolean).join(" · "), fleet]}
      badges={<AssignmentBadges a={a} />}
      notice={
        <>
          {note && (
            <InlineAlert tone={a.status === "SUSPENDED" ? "warning" : "info"}>
              {t(`note.${note}`)}
              {reason && (
                <>
                  {" "}
                  <span className="font-medium">{t("reason")}:</span> {reason}
                </>
              )}
            </InlineAlert>
          )}
          <Problems a={a} list={a.problems} tone="danger" />
          <Problems a={a} list={a.warnings} tone="warning" />
          <p className="text-sm text-muted-foreground">{t("readOnly")}</p>
        </>
      }
    >
      <DetailSection title={t("pair")} icon={Car}>
        <KeyValueGrid
          columns={3}
          items={[
            {
              label: tList("col.driver"),
              value: a.driver.userId ? (
                <Link
                  href={`/drivers/${encodeURIComponent(a.driver.userId)}`}
                  className={linkClass}
                >
                  {driver}
                </Link>
              ) : (
                driver
              ),
            },
            {
              label: tList("col.vehicle"),
              value: a.vehicle.id ? (
                <Link href={`/vehicles/${encodeURIComponent(a.vehicle.id)}`} className={linkClass}>
                  {vehicle || a.vehicle.plate}
                </Link>
              ) : (
                vehicle
              ),
            },
            {
              label: tList("col.fleet"),
              value: a.fleet.userId ? (
                <Link href={fleetHref(a.fleet.userId)} className={linkClass}>
                  {fleet}
                </Link>
              ) : (
                fleet
              ),
            },
            { label: t("email"), value: a.driver.email },
            { label: t("plate"), value: <span className="font-mono">{a.vehicle.plate}</span> },
            { label: t("year"), value: a.vehicle.year ? String(a.vehicle.year) : "" },
            { label: t("licence"), value: a.driverLicence },
          ]}
        />
      </DetailSection>

      <DetailSection title={t("assignment")} icon={Link2}>
        <KeyValueGrid
          items={[
            { label: t("assignedOn"), value: day(a.assignedAt) },
            { label: t("assignedBy"), value: a.assignedBy },
            ...(a.suspension
              ? [
                  { label: t("suspendedOn"), value: day(a.suspendedAt) },
                  { label: t("suspendedBy"), value: a.suspension.by },
                ]
              : []),
            ...(a.ending
              ? [
                  { label: t("endedOn"), value: day(a.endedAt) },
                  { label: t("endedBy"), value: a.ending.by },
                ]
              : []),
            { label: t("notes"), value: a.notes },
          ]}
        />
        {(a.previous || a.next) && (
          <ul className="mt-4 flex flex-col gap-2 text-sm">
            {a.previous && (
              <li>
                <Link href={assignmentHref(a.previous.id)} className={linkClass}>
                  {t("previous")}
                </Link>
                {a.previous.at && (
                  <span className="text-muted-foreground"> · {day(a.previous.at)}</span>
                )}
              </li>
            )}
            {a.next && (
              <li>
                <Link href={assignmentHref(a.next.id)} className={linkClass}>
                  {t("next")}
                </Link>
                {a.next.at && <span className="text-muted-foreground"> · {day(a.next.at)}</span>}
              </li>
            )}
          </ul>
        )}
      </DetailSection>

      <DetailSection title={t("history")} icon={History}>
        <HistoryList a={a} />
      </DetailSection>
    </DetailPage>
  );
}

/** Each reason in words, with the admin page where it can be looked at. */
function Problems({
  a,
  list,
  tone,
}: {
  a: Detail;
  list: AssignmentProblem[];
  tone: "danger" | "warning";
}) {
  const t = useTranslations("assignments.detail");
  const text = useProblemText();
  if (!list.length) return null;
  const to = (code: string) => {
    const place = problemPlace(code);
    if (place === "vehicle" && a.vehicle.id)
      return { href: `/vehicles/${encodeURIComponent(a.vehicle.id)}`, label: t("openVehicle") };
    if (place === "driver" && a.driver.profileId)
      return { href: eligibilityHref(a.driver.profileId), label: t("openEligibility") };
    if (place === "link" && a.driver.profileId)
      return {
        href: associationsHref({ driverProfileId: a.driver.profileId }),
        label: t("openLink"),
      };
    return null;
  };
  return (
    <InlineAlert tone={tone}>
      <div className="flex flex-col gap-2">
        <span className="font-medium">{t(tone === "danger" ? "problems" : "warnings")}</span>
        <ul className="flex list-disc flex-col gap-1 pl-4">
          {list.map((p, i) => {
            const link = to(p.code);
            return (
              <li key={p.code || i}>
                {text(p)}
                {link && (
                  <>
                    {" "}
                    <Link href={link.href} className={linkClass}>
                      {link.label}
                    </Link>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </InlineAlert>
  );
}

const TONE = {
  CREATED: "success",
  REACTIVATED: "success",
  SUSPENDED: "warning",
  TERMINATED: "danger",
  REPLACED: "default",
} as const;

function HistoryList({ a }: { a: Detail }) {
  const t = useTranslations("assignments.detail");
  const items = a.history.map((h): TimelineItem => {
    const known = ASSIGNMENT_EVENTS.find((e) => e === h.action);
    // A pair made by "Change" starts with CREATED too, with the change's reason.
    const title = !known
      ? humanizeCode(h.action)
      : t(known === "CREATED" && a.previous ? "event.CREATED_CHANGE" : `event.${known}`);
    return {
      id: h.id,
      at: h.at ?? "",
      by: h.by ? `${h.by} (${t(`side.${h.side}`)})` : h.side === "system" ? t("system") : undefined,
      tone: known ? TONE[known] : "default",
      title,
      description: h.reason || undefined,
    };
  });
  return (
    <div className="pl-1.5">
      <Timeline items={items} emptyLabel={t("noHistory")} />
    </div>
  );
}
