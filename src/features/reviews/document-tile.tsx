"use client";

import { useState } from "react";
import { Eye, FileText, Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { FileViewerDialog, type ViewerFile } from "./file-viewer";

const looksPdf = (file: ViewerFile) =>
  file.mimeType === "application/pdf" || /\.pdf($|[?#])/i.test(file.url ?? "");

/**
 * Food's document preview (DocumentViewer; design_plan.md X6b): a label, a
 * 10rem box and a pink "View" link; click opens the large viewer.
 *
 * A file with a plain `url` (fleet-manager documents, old uploads) shows its
 * picture right away. A private driver file shows a lock tile instead: its
 * link is asked for only on click (guide §4.3, ~2 min, never kept), which also
 * spares the API one request per file on every page view.
 */
export function DocumentTile({
  label,
  file,
  className,
}: {
  label: React.ReactNode;
  file: ViewerFile;
  className?: string;
}) {
  const t = useTranslations("review.file");
  const [open, setOpen] = useState(false);
  const [broken, setBroken] = useState(false);
  const pdf = looksPdf(file);
  const inline = !!file.url && !pdf && !broken;

  return (
    <div className={cn("flex min-w-0 flex-col items-start", className)}>
      <p className="mb-2 truncate text-sm font-medium text-gray-500">{label}</p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("title", { name: file.label })}
        className="relative grid h-40 w-full place-items-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50 outline-none hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring"
      >
        {inline ? (
          // eslint-disable-next-line @next/next/no-img-element -- document photo of any host
          <img
            src={file.url}
            alt=""
            loading="lazy"
            onError={() => setBroken(true)}
            className="size-full object-cover"
          />
        ) : (
          <span className="flex flex-col items-center gap-2 px-3 text-center text-xs text-gray-500">
            {pdf ? (
              <FileText aria-hidden className="size-8 text-primary" />
            ) : (
              <Lock aria-hidden className="size-7 text-primary" />
            )}
            {pdf ? t("pdfTile") : t("privateTile")}
          </span>
        )}
      </button>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-1 flex items-center gap-1 rounded text-sm text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Eye aria-hidden className="size-3.5" />
        {t("view")}
      </button>
      <FileViewerDialog file={file} open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
