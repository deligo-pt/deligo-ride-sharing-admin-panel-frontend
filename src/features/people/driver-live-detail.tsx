"use client";

import { useQuery } from "@tanstack/react-query";
import {
  CarFront,
  CircleGauge,
  ClipboardCheck,
  FileText,
  Handshake,
  Link2,
  Star,
  UserRound,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/badges/status-badge";
import { KeyValueGrid } from "@/components/detail/detail-parts";
import { BackLink, DetailPage, DetailSection } from "@/components/detail/food-detail";
import { DetailSkeleton, EmptyState, ErrorState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { assignmentsHref } from "@/features/assignments/queries";
import { OpenAssignmentLink } from "@/features/assignments/open-assignment-link";
import { Link } from "@/i18n/navigation";
import { useFormat } from "@/lib/use-format";
import { eligibilityHref } from "@/features/eligibility/queries";
import { associationsHref } from "@/features/associations/queries";
import { BlockControl } from "@/features/reviews/block-control";
import { StatusControl } from "./status-control";
import { useRegistrationIndex } from "@/features/reviews/pending-documents-card";
import { registrationHref, registrationQueueKey } from "@/features/reviews/registration-queue-card";
import { DocumentTile } from "@/features/reviews/document-tile";
import { QualificationsSection } from "@/features/reviews/qualifications-section";
import { driverDocumentsKey, toViewerFile } from "@/features/reviews/registration-documents";
import { registrationKey } from "@/features/reviews/registration-review";
import {
  getRegistration,
  listDriverDocuments,
  type RegistrationDetail,
} from "@/services/registration-review";
import { isQualification, type DocumentRecord } from "@/lib/api/review-types";

import { driversKey, driversQuery } from "./queries";

type Tone = "success" | "warning" | "danger" | "info" | "neutral";
const STATE_TONE: Record<string, Tone> = {
  VERIFIED: "success",
  PENDING: "info",
  MISSING: "neutral",
  REJECTED: "danger",
  EXPIRED: "warning",
  EXPIRY_MISSING: "warning",
  RECONCILIATION_REQUIRED: "warning",
};

/**
 * One driver from the real API (admin_plan.md R11). There is no
 * `GET /users/:id`, so the account comes from the driver list (cached with
 * it), and the personal details, address and documents from their
 * registration, when they have one.
 */
export function DriverLiveDetail({ id }: { id: string }) {
  const t = useTranslations("people.driver");
  const tList = useTranslations("people.drivers");
  const format = useFormat();
  const drivers = useQuery(driversQuery);
  const index = useRegistrationIndex();
  const user = drivers.data?.find((u) => u.id === id);
  const summary = user?.driver ? index.data?.get(user.driver.profileId) : undefined;
  const registration = useQuery({
    queryKey: registrationKey(summary?.id ?? ""),
    queryFn: () => getRegistration(summary!.id),
    enabled: !!summary,
  });

  if (drivers.isPending) return <DetailSkeleton />;
  if (drivers.isError)
    return (
      <ErrorState
        error={drivers.error}
        title={t("loadFailed")}
        onRetry={() => void drivers.refetch()}
      />
    );
  if (!user)
    return (
      <div className="flex flex-col gap-4">
        <BackLink href="/drivers" label={t("back")} />
        <EmptyState title={t("notFound")} description={t("notFoundBody")} />
      </div>
    );

  const d = user.driver;
  const reg: RegistrationDetail | undefined = registration.data;

  return (
    <DetailPage
      back={{ href: "/drivers", label: t("back") }}
      title={user.name}
      photoUrl={reg?.personalInfo.profilePicture}
      avatarText={user.name}
      lines={[user.name !== user.email ? user.email : null, user.phone]}
      badges={
        <>
          <StatusBadge kind="userAccount" value={user.accountStatus} />
          {d && <StatusBadge kind="kyc" value={d.kycStatus} />}
          {d && (
            <Badge variant={d.online ? "success" : "neutral"} className="text-micro h-5">
              {tList(d.online ? "onlineYes" : "onlineNo")}
            </Badge>
          )}
        </>
      }
      actions={
        <>
          {d && (
            <Button asChild variant="outline">
              <Link href={eligibilityHref(d.profileId)}>
                <CircleGauge aria-hidden />
                {t("eligibility")}
              </Link>
            </Button>
          )}
          {d && (
            <Button asChild variant="outline">
              <Link href={associationsHref({ driverProfileId: d.profileId })}>
                <Handshake aria-hidden />
                {t("associations")}
              </Link>
            </Button>
          )}
          {d && (
            <Button asChild variant="outline">
              <Link href={assignmentsHref({ driverProfileId: d.profileId })}>
                <Link2 aria-hidden />
                {t("assignments")}
              </Link>
            </Button>
          )}
          <BlockControl
            userId={user.id}
            name={user.name}
            accountStatus={user.accountStatus}
            module="drivers"
            invalidate={[driversKey, [...registrationQueueKey]]}
          />
          <StatusControl
            userId={user.id}
            name={user.name}
            role={user.role}
            accountStatus={user.accountStatus}
            module="drivers"
            invalidate={[driversKey, [...registrationQueueKey]]}
          />
        </>
      }
    >
      {/* Registration first: it is where the work on a driver happens. */}
      <DetailSection title={t("registration.title")} icon={ClipboardCheck}>
        <div className="flex flex-col gap-4">
          {index.isPending ? (
            <Skeleton className="h-16 w-full" />
          ) : !summary ? (
            <p className="text-muted-foreground text-sm">{t("registration.none")}</p>
          ) : (
            <>
              <KeyValueGrid
                columns={3}
                items={[
                  {
                    label: t("registration.status"),
                    value: <StatusBadge kind="registration" value={summary.status} />,
                  },
                  {
                    label: t("registration.submitted"),
                    value: summary.submittedAt
                      ? format.dateTime(summary.submittedAt)
                      : t("registration.notSent"),
                  },
                  {
                    label: t("registration.completed"),
                    value: reg?.registration.completedAt
                      ? format.dateTime(reg.registration.completedAt)
                      : "—",
                  },
                ]}
              />
              <div>
                <Button asChild size="sm">
                  <Link href={registrationHref(summary.id)}>
                    {summary.status === "SUBMITTED"
                      ? t("registration.review")
                      : t("registration.open")}
                  </Link>
                </Button>
              </div>
            </>
          )}
        </div>
      </DetailSection>

      <DetailSection title={t("documents.title")} icon={FileText}>
        <DriverDocuments reg={reg} loading={!!summary && registration.isPending} />
      </DetailSection>

      {d && <QualificationsSection driverProfileId={d.profileId} registrationId={summary?.id} />}

      <DetailSection title={t("personal.title")} icon={UserRound}>
        {summary && registration.isPending ? (
          <Skeleton className="h-24 w-full" />
        ) : !reg ? (
          <p className="text-muted-foreground text-sm">{t("personal.none")}</p>
        ) : (
          <PersonalAndAddress reg={reg} />
        )}
      </DetailSection>

      <DetailSection title={t("account.title")} icon={UserRound}>
        <KeyValueGrid
          items={[
            { label: t("account.email"), value: user.email },
            { label: t("account.phone"), value: user.phone ?? "" },
            {
              label: t("account.status"),
              value: <StatusBadge kind="userAccount" value={user.accountStatus} />,
            },
            {
              label: t("account.userId"),
              value: <span className="font-mono text-xs break-all">{user.id}</span>,
            },
          ]}
        />
      </DetailSection>
      {d && (
        <DetailSection title={t("driving.title")} icon={Star}>
          <KeyValueGrid
            items={[
              {
                label: t("driving.rating"),
                value:
                  d.rating != null ? (
                    <span className="inline-flex items-center gap-1">
                      <Star aria-hidden className="size-3.5 fill-current text-amber-500" />
                      {t("driving.ratingValue", { rating: d.rating.toFixed(1) })}
                    </span>
                  ) : (
                    tList("noRating")
                  ),
              },
              { label: t("driving.rides"), value: String(d.rides) },
              { label: t("driving.licence"), value: d.licenceNumber ?? "" },
            ]}
          />
        </DetailSection>
      )}
      {d && (
        <DetailSection
          title={t("vehicle.title")}
          icon={CarFront}
          aside={<OpenAssignmentLink driverProfileId={d.profileId} />}
        >
          {!d.vehicle ? (
            <p className="text-muted-foreground text-sm">{t("vehicle.none")}</p>
          ) : (
            <KeyValueGrid
              items={[
                {
                  label: t("vehicle.make"),
                  value: [d.vehicle.brand, d.vehicle.model].filter(Boolean).join(" "),
                },
                {
                  label: t("vehicle.plate"),
                  value: <span className="font-mono">{d.vehicle.plate}</span>,
                },
                { label: t("vehicle.type"), value: d.vehicle.type },
                { label: t("vehicle.class"), value: humanize(d.vehicle.vehicleClass) },
                { label: t("vehicle.approval"), value: humanize(d.vehicle.approvalStatus) },
              ]}
            />
          )}
        </DetailSection>
      )}
    </DetailPage>
  );
}

/** `PENDING_REVIEW` → "Pending review": vehicle values have no translations yet (R14). */
const humanize = (v: string) =>
  v ? v.charAt(0) + v.slice(1).toLowerCase().replaceAll("_", " ") : "";

/**
 * Food's documents section (DeliveryPartnerDetails → DocumentViewer): every
 * file as a labelled 10 rem preview with "View", four per row on wide
 * screens. The newest version of each document, with its state; decisions
 * stay on the registration review. Private files load as they scroll into
 * view (document-tile.tsx).
 */
function DriverDocuments({ reg, loading }: { reg?: RegistrationDetail; loading: boolean }) {
  const t = useTranslations("people.driver.documents");
  const tDoc = useTranslations("review.docType");
  const tState = useTranslations("status.documentState");
  const tRole = useTranslations("review.fileRole");
  const driverProfileId = reg?.driverProfileId ?? "";
  const versions = useQuery({
    queryKey: driverDocumentsKey(driverProfileId),
    queryFn: () => listDriverDocuments(driverProfileId, { limit: 100 }),
    enabled: !!driverProfileId,
  });
  if (loading || (driverProfileId && versions.isPending))
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-48 w-full" />
        ))}
      </div>
    );

  // Newest version of each type (the list comes newest first per type).
  const newest = new Map<string, DocumentRecord>();
  for (const r of versions.data?.items ?? [])
    // The certificates have their own section.
    if (!isQualification(r.type))
      if (!newest.has(r.type) || r.version > newest.get(r.type)!.version) newest.set(r.type, r);
  const states = new Map((reg?.documents ?? []).map((x) => [x.type, x.state]));
  const order = (reg?.documents ?? []).map((x) => x.type).filter((x) => x !== "UNKNOWN");
  const types = [...order, ...[...newest.keys()].filter((x) => !order.includes(x as never))];
  const role = (r: string) => {
    const key = r.toUpperCase() as "FRONT";
    return tRole.has(key) ? tRole(key) : r;
  };

  const groups = types
    .map((type) => ({ type, record: newest.get(type), state: states.get(type as never) }))
    .filter((g) => g.record?.files.length);
  if (!groups.length) return <p className="text-sm text-gray-500 italic">{t("none")}</p>;

  return (
    <>
      <p className="mb-4 text-sm text-gray-500">{t("body")}</p>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:gap-6 xl:grid-cols-4">
        {groups.flatMap(({ type, record, state }) =>
          record!.files.map((f, i) => {
            const name = tDoc(type as "TAX_ID");
            const label = record!.files.length > 1 ? `${name} · ${role(f.role)}` : name;
            return (
              <div key={f.id || f.legacyUrl || `${type}-${i}`} className="min-w-0">
                <DocumentTile file={toViewerFile(f, label)} label={label} autoPreview />
                {i === 0 && state && state !== "UNKNOWN" && (
                  <Badge variant={STATE_TONE[state] ?? "neutral"} className="text-micro mt-1 h-5">
                    {tState(state as "VERIFIED")}
                  </Badge>
                )}
              </div>
            );
          }),
        )}
      </div>
    </>
  );
}

function PersonalAndAddress({ reg }: { reg: RegistrationDetail }) {
  const t = useTranslations("review.registration");
  const tHere = useTranslations("people.driver");
  const format = useFormat();
  const p = reg.personalInfo;
  const a = reg.address;
  return (
    <div className="flex flex-col gap-6">
      <KeyValueGrid
        columns={2}
        items={[
          { label: t("personal.firstName"), value: p.firstName },
          { label: t("personal.lastName"), value: p.lastName },
          {
            label: t("personal.dateOfBirth"),
            value: p.dateOfBirth ? format.date(p.dateOfBirth) : "",
          },
          { label: t("personal.nationality"), value: p.nationality },
          { label: t("personal.nif"), value: p.nif },
          { label: t("personal.imt"), value: p.imtDriverRegistrationNumber },
          { label: t("personal.licenceNumber"), value: p.licenseNumber },
          { label: t("personal.licenceCategory"), value: p.licenseCategory },
          {
            label: t("personal.licenceIssued"),
            value: p.licenseIssueDate ? format.date(p.licenseIssueDate) : "",
          },
        ]}
      />
      <div className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold">{tHere("address.title")}</h3>
        <KeyValueGrid
          columns={2}
          items={[
            {
              label: t("address.street"),
              value: [a.streetName, a.buildingNumber].filter(Boolean).join(", "),
            },
            { label: t("address.line2"), value: a.addressLine2 },
            { label: t("address.postalCode"), value: a.postalCode },
            { label: t("address.city"), value: a.city },
            { label: t("address.municipality"), value: a.municipality },
            { label: t("address.district"), value: a.district },
            { label: t("address.country"), value: a.countryCode },
          ]}
        />
      </div>
    </div>
  );
}
