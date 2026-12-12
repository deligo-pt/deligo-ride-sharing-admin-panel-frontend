"use client";

import { useQuery } from "@tanstack/react-query";
import { CarFront, ClipboardCheck, FileText, Star, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/badges/status-badge";
import { DetailHeader, KeyValueGrid } from "@/components/detail/detail-parts";
import { DetailSkeleton, EmptyState, ErrorState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { useFormat } from "@/lib/use-format";
import { BlockControl } from "@/features/reviews/block-control";
import { useRegistrationIndex } from "@/features/reviews/pending-documents-card";
import { registrationHref, registrationQueueKey } from "@/features/reviews/registration-queue-card";
import { registrationKey } from "@/features/reviews/registration-review";
import { getRegistration, type RegistrationDetail } from "@/services/registration-review";
import { listAllUsers } from "@/services/people";
import { driversKey } from "./drivers-live-list";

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
  const drivers = useQuery({ queryKey: driversKey, queryFn: () => listAllUsers("DRIVER") });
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
      <div className="flex flex-col gap-6">
        <DetailHeader backHref="/drivers" backLabel={t("back")} title={t("notFound")} />
        <EmptyState title={t("notFound")} description={t("notFoundBody")} />
      </div>
    );

  const d = user.driver;
  const reg: RegistrationDetail | undefined = registration.data;

  return (
    <div className="flex flex-col gap-6">
      <DetailHeader
        backHref="/drivers"
        backLabel={t("back")}
        title={user.name}
        subtitle={user.name !== user.email ? user.email : undefined}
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
          <BlockControl
            userId={user.id}
            name={user.name}
            accountStatus={user.accountStatus}
            module="drivers"
            invalidate={[driversKey, [...registrationQueueKey]]}
          />
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="flex min-w-0 flex-col gap-6">
          {/* Registration first: it is where the work on a driver happens. */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardCheck aria-hidden className="text-primary size-4.5" />
                {t("registration.title")}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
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
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText aria-hidden className="text-primary size-4.5" />
                {t("documents.title")}
              </CardTitle>
              <CardDescription>{t("documents.body")}</CardDescription>
            </CardHeader>
            <CardContent>
              <DocumentStates reg={reg} loading={!!summary && registration.isPending} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserRound aria-hidden className="text-primary size-4.5" />
                {t("personal.title")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {summary && registration.isPending ? (
                <Skeleton className="h-24 w-full" />
              ) : !reg ? (
                <p className="text-muted-foreground text-sm">{t("personal.none")}</p>
              ) : (
                <PersonalAndAddress reg={reg} />
              )}
            </CardContent>
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>{t("account.title")}</CardTitle>
            </CardHeader>
            <CardContent>
              <KeyValueGrid
                columns={1}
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
            </CardContent>
          </Card>
          {d && (
            <Card>
              <CardHeader>
                <CardTitle>{t("driving.title")}</CardTitle>
              </CardHeader>
              <CardContent>
                <KeyValueGrid
                  columns={1}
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
              </CardContent>
            </Card>
          )}
          {d && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CarFront aria-hidden className="text-primary size-4.5" />
                  {t("vehicle.title")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {!d.vehicle ? (
                  <p className="text-muted-foreground text-sm">{t("vehicle.none")}</p>
                ) : (
                  <KeyValueGrid
                    columns={1}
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
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

/** `PENDING_REVIEW` → "Pending review": vehicle values have no translations yet (R14). */
const humanize = (v: string) =>
  v ? v.charAt(0) + v.slice(1).toLowerCase().replaceAll("_", " ") : "";

function DocumentStates({ reg, loading }: { reg?: RegistrationDetail; loading: boolean }) {
  const t = useTranslations("people.driver.documents");
  const tDoc = useTranslations("review.docType");
  const tState = useTranslations("status.documentState");
  if (loading) return <Skeleton className="h-24 w-full" />;
  const docs = (reg?.documents ?? []).filter((x) => x.type !== "UNKNOWN");
  if (!docs.length) return <p className="text-muted-foreground text-sm">{t("none")}</p>;
  return (
    <ul className="divide-y">
      {docs.map((x) => (
        <li key={x.type} className="flex items-center justify-between gap-3 py-2.5 text-sm">
          <span>{tDoc(x.type as "TAX_ID")}</span>
          <Badge variant={STATE_TONE[x.state] ?? "neutral"} className="text-micro h-5">
            {x.state === "UNKNOWN" ? "—" : tState(x.state as "VERIFIED")}
          </Badge>
        </li>
      ))}
    </ul>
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
