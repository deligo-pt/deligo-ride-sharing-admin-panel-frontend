"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, ExternalLink, FileText, Lock, RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import type { FileLink } from "@/lib/api/review-types";
import { getFileLink } from "@/services/registration-review";
import { useReviewProblem } from "./review-problem";
import { ReviewProblemAlert } from "./review-problem-alert";

/**
 * A document file to look at (admin_plan.md R1, guide §4.3):
 * - `fileId`: a private driver file. A link is asked for only when the viewer
 *   opens; it lasts ~2 min, is used as returned, never cached, stored or
 *   logged. `legacyUrl` is the fallback for 409 LEGACY_FILE.
 * - `url`: a plain file URL (older files, operator documents).
 */
export type ViewerFile = { label: string; mimeType?: string } & (
  | { fileId: string; legacyUrl?: string | null; url?: never }
  | { url: string; fileId?: never; legacyUrl?: never }
);

const isPdf = (file: ViewerFile, url: string | null) =>
  file.mimeType === "application/pdf" || /\.pdf($|[?#])/i.test(url ?? "");

/** "Open file" button + viewer, for lists of documents. */
export function OpenFileButton({
  file,
  children,
  ...props
}: { file: ViewerFile; children?: React.ReactNode } & Omit<
  React.ComponentProps<typeof Button>,
  "onClick"
>) {
  const t = useTranslations("review.file");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" {...props} onClick={() => setOpen(true)}>
        {children ?? (
          <>
            <FileText aria-hidden />
            {t("open")}
          </>
        )}
      </Button>
      <FileViewerDialog file={file} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function FileViewerDialog({
  file,
  open,
  getLink,
  onClose,
}: {
  file: ViewerFile;
  open: boolean;
  /** How to ask for the link of a private file that isn't a driver's. */
  getLink?: () => Promise<FileLink>;
  onClose: () => void;
}) {
  const t = useTranslations("review.file");
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t("title", { name: file.label })}</DialogTitle>
          {file.fileId && (
            <DialogDescription className="flex items-center gap-1.5">
              <Lock aria-hidden className="size-3.5" />
              {t("privacy")}
            </DialogDescription>
          )}
        </DialogHeader>
        {/* Mounted only while open: closing drops the link. */}
        {open &&
          (file.fileId ? (
            <PrivateFile file={file} getLink={getLink} />
          ) : (
            <FileBody file={file} url={file.url!} />
          ))}
      </DialogContent>
    </Dialog>
  );
}

function PrivateFile({ file, getLink }: { file: ViewerFile; getLink?: () => Promise<FileLink> }) {
  const t = useTranslations("review.file");
  const problemOf = useReviewProblem();
  // The link is never kept: no cache time, no retry, and a new one on "Open again".
  const query = useQuery({
    queryKey: ["review-file-link", file.fileId],
    queryFn: () => (getLink ? getLink() : getFileLink(file.fileId!)),
    gcTime: 0,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const link = query.data;
  // Which link ran out (a new link is fresh again, without resetting state in an effect).
  const [expiredLink, setExpiredLink] = useState<typeof link | null>(null);
  const expired = !!link && expiredLink === link;

  useEffect(() => {
    if (!link?.expiresAt) return;
    const ms = new Date(link.expiresAt).getTime() - Date.now();
    if (!Number.isFinite(ms)) return;
    const timer = setTimeout(() => setExpiredLink(link), Math.max(0, ms));
    return () => clearTimeout(timer);
  }, [link]);

  const again = (
    <Button
      variant="outline"
      size="sm"
      onClick={() => void query.refetch()}
      disabled={query.isFetching}
    >
      <RefreshCw aria-hidden />
      {t("openAgain")}
    </Button>
  );

  if (query.isPending || (query.isFetching && expired))
    return (
      <div className="flex flex-col gap-2" aria-busy>
        <Skeleton className="h-72 w-full" />
        <p className="text-muted-foreground text-xs">{t("loading")}</p>
      </div>
    );

  if (query.isError) {
    const problem = problemOf(query.error);
    if (problem.legacyFile && file.legacyUrl) return <FileBody file={file} url={file.legacyUrl} />;
    return (
      <div className="flex flex-col items-start gap-3">
        <ReviewProblemAlert problem={problem} className="w-full" />
        {again}
      </div>
    );
  }

  if (expired || !link)
    return (
      <div className="flex flex-col items-start gap-3">
        <InlineAlert tone="info" className="w-full">
          {t("expired")}
        </InlineAlert>
        {again}
      </div>
    );

  return <FileBody file={file} url={link.url} onBroken={() => setExpiredLink(link)} />;
}

function FileBody({
  file,
  url,
  onBroken,
}: {
  file: ViewerFile;
  url: string;
  onBroken?: () => void;
}) {
  const t = useTranslations("review.file");
  const [failed, setFailed] = useState(false);

  if (isPdf(file, url))
    return (
      <div className="flex flex-col items-start gap-3">
        <div className="flex items-center gap-3 rounded-lg border p-4">
          <FileText aria-hidden className="text-primary size-8 shrink-0" />
          <p className="text-muted-foreground text-sm">{t("pdfHint")}</p>
        </div>
        <Button asChild>
          <a href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
            <Download aria-hidden />
            {t("download")}
          </a>
        </Button>
      </div>
    );

  if (failed)
    return (
      <div className="flex flex-col items-start gap-3">
        <InlineAlert tone="warning" className="w-full">
          {t("imageFailed")}
        </InlineAlert>
        {onBroken && (
          <Button variant="outline" size="sm" onClick={onBroken}>
            <RefreshCw aria-hidden />
            {t("openAgain")}
          </Button>
        )}
      </div>
    );

  return (
    <div className="flex flex-col gap-3">
      <div className="bg-muted/40 flex max-h-[70vh] justify-center overflow-auto rounded-lg border">
        {/* A plain <img>: the link is short-lived and on a storage host next/image doesn't know. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={t("imageAlt", { name: file.label })}
          referrerPolicy="no-referrer"
          className="h-auto max-w-full object-contain"
          onError={() => setFailed(true)}
        />
      </div>
      <Button variant="outline" size="sm" asChild className="self-start">
        <a href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
          <ExternalLink aria-hidden />
          {t("newTab")}
        </a>
      </Button>
    </div>
  );
}
