"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, FileClock, FileText, RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/badges/status-badge";
import { InlineAlert } from "@/components/feedback/inline-alert";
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
import { Link } from "@/i18n/navigation";
import { useFormat } from "@/lib/use-format";
import {
  listPendingDocuments,
  listRegistrations,
  type DocumentRecord,
  type RegistrationSummary,
} from "@/services/registration-review";
import { OpenFileButton } from "./file-viewer";
import { registrationHref } from "./registration-queue-card";

export const pendingDocumentsKey = ["review", "pending-documents"] as const;
const PAGE_SIZE = 20;

/**
 * Every registration, by driver profile — the pending queue carries only ids
 * (guide §4.2), so the driver's name and the link to their registration come
 * from here. 100 per page, all pages (20 registrations today).
 */
export function useRegistrationIndex() {
  return useQuery({
    queryKey: ["review", "registrations", "index"],
    queryFn: async () => {
      const byProfile = new Map<string, RegistrationSummary>();
      for (let page = 1, pages = 1; page <= pages; page++) {
        const result = await listRegistrations({ page, limit: 100 });
        pages = result.totalPages;
        for (const r of result.items) byProfile.set(r.driverProfileId, r);
      }
      return byProfile;
    },
    staleTime: 60_000,
  });
}

/**
 * All driver documents waiting for review (admin_plan.md R6, guide §4.2):
 * `/driver-documents/records/pending`, oldest first. Read-only — the decision
 * belongs on the registration page, where the guide's order is kept.
 */
export function PendingDocumentsCard() {
  const t = useTranslations("review.pending");
  const tDoc = useTranslations("review.docType");
  const tRole = useTranslations("review.fileRole");
  const format = useFormat();
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: [...pendingDocumentsKey, page],
    queryFn: () => listPendingDocuments(page, PAGE_SIZE),
    placeholderData: keepPreviousData,
  });
  const index = useRegistrationIndex();
  const data = query.data;
  // "Expired" is judged against when the list was loaded, which keeps render pure.
  const now = query.dataUpdatedAt;

  const docName = (r: DocumentRecord) => (r.type === "UNKNOWN" ? "—" : tDoc(r.type));
  const roleLabel = (role: string) => {
    const key = role.toUpperCase() as "FRONT";
    return tRole.has(key) ? tRole(key) : role;
  };
  const driverOf = (r: DocumentRecord) => index.data?.get(r.driverProfileId) ?? null;

  const Driver = ({ r }: { r: DocumentRecord }) => {
    const reg = driverOf(r);
    if (index.isPending) return <Skeleton className="h-4 w-32" />;
    return reg ? (
      <div className="min-w-0">
        <div className="truncate font-medium">{reg.driver.name || reg.driver.email}</div>
        <div className="text-muted-foreground truncate text-xs">{reg.driver.email}</div>
      </div>
    ) : (
      <div className="min-w-0">
        <div className="text-muted-foreground truncate">{t("unknownDriver")}</div>
        <div className="text-muted-foreground truncate font-mono text-xs">{r.userId}</div>
      </div>
    );
  };
  const Expiry = ({ r }: { r: DocumentRecord }) =>
    r.expiresAt ? (
      <span className={new Date(r.expiresAt).getTime() < now ? "text-destructive" : undefined}>
        {format.date(r.expiresAt)}
        {new Date(r.expiresAt).getTime() < now && ` · ${t("expired")}`}
      </span>
    ) : (
      <span className="text-muted-foreground">{t("noExpiry")}</span>
    );
  const Files = ({ r }: { r: DocumentRecord }) => (
    <div className="flex flex-wrap gap-1.5">
      {r.files.map((f) => (
        <OpenFileButton
          key={f.id}
          file={{
            label: `${docName(r)} · ${roleLabel(f.role)}`,
            fileId: f.id,
            legacyUrl: f.legacyUrl,
            mimeType: f.mimeType,
          }}
        >
          <FileText aria-hidden />
          {roleLabel(f.role)}
        </OpenFileButton>
      ))}
    </div>
  );
  const Go = ({ r }: { r: DocumentRecord }) => {
    const reg = driverOf(r);
    if (!reg)
      return (
        <span className="text-muted-foreground text-xs whitespace-nowrap">
          {index.isPending ? "" : t("noRegistration")}
        </span>
      );
    return (
      <Button size="sm" asChild>
        <Link href={registrationHref(reg.id)}>{t("open")}</Link>
      </Button>
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileClock aria-hidden className="size-4.5 text-primary" />
          {t("title")}
          {!!data?.total && <Badge variant="warning">{data.total}</Badge>}
        </CardTitle>
        <CardDescription>{t("body")}</CardDescription>
        <CardAction>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("refresh")}
            onClick={() => void Promise.all([query.refetch(), index.refetch()])}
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
          <div className={query.isFetching ? "opacity-60 transition-opacity" : undefined}>
            <div className="max-lg:hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("col.driver")}</TableHead>
                    <TableHead>{t("col.document")}</TableHead>
                    <TableHead>{t("col.submitted")}</TableHead>
                    <TableHead>{t("col.expires")}</TableHead>
                    <TableHead>{t("col.registration")}</TableHead>
                    <TableHead>{t("col.files")}</TableHead>
                    <TableHead className="w-0" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data!.items.map((r) => {
                    const reg = driverOf(r);
                    return (
                      <TableRow key={r.id}>
                        <TableCell className="max-w-56">
                          <Driver r={r} />
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{docName(r)}</div>
                          <div className="text-muted-foreground text-xs">
                            {t("version", { version: r.version })}
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {r.submittedAt ? format.dateTime(r.submittedAt) : "—"}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <Expiry r={r} />
                        </TableCell>
                        <TableCell>
                          {reg ? <StatusBadge kind="registration" value={reg.status} /> : "—"}
                        </TableCell>
                        <TableCell>
                          <Files r={r} />
                        </TableCell>
                        <TableCell>
                          <Go r={r} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            <ul className="flex flex-col gap-2 lg:hidden">
              {data!.items.map((r) => (
                <li key={r.id} className="flex flex-col gap-2 rounded-lg border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <Driver r={r} />
                    {driverOf(r) && <StatusBadge kind="registration" value={driverOf(r)!.status} />}
                  </div>
                  <div className="text-sm">
                    <span className="font-medium">{docName(r)}</span>
                    <span className="text-muted-foreground">
                      {" "}
                      · {t("version", { version: r.version })}
                    </span>
                  </div>
                  <div className="text-muted-foreground flex flex-wrap gap-x-3 text-xs">
                    <span>
                      {t("col.submitted")}: {r.submittedAt ? format.dateTime(r.submittedAt) : "—"}
                    </span>
                    <span>
                      {t("col.expires")}: <Expiry r={r} />
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Files r={r} />
                    <Go r={r} />
                  </div>
                </li>
              ))}
            </ul>
            {data!.totalPages > 1 && (
              <div className="mt-3 flex items-center justify-end gap-2 text-sm">
                <span className="text-muted-foreground">
                  {t("page", { page: data!.page, pages: data!.totalPages, total: data!.total })}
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
          </div>
        )}
      </CardContent>
    </Card>
  );
}
