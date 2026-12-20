"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Eye, FileText, Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { getFilePreviewLink } from "@/services/registration-review";
import { FileViewerDialog, type ViewerFile } from "./file-viewer";

const looksPdf = (file: ViewerFile) =>
  file.mimeType === "application/pdf" || /\.pdf($|[?#])/i.test(file.url ?? "");

/**
 * Food's document preview (DocumentViewer; design_plan.md X6b): a label, a
 * 10rem box and a pink "View" link; click opens the large viewer.
 *
 * A file with a plain `url` (fleet-manager documents, old uploads) shows its
 * picture right away. A private driver file with `autoPreview` shows its
 * picture too, like food: the short-lived link (guide §4.3, ~2 min, used as
 * returned, never kept) is asked for only once the tile scrolls into view, so
 * a page costs one request per *visible* file. Until the admin confirmed a
 * code (step-up) it stays locked; opening the file asks for it. Without `autoPreview` (older
 * versions) it stays a lock tile that opens on click.
 */
export function DocumentTile({
  label,
  file,
  autoPreview = false,
  className,
}: {
  label: React.ReactNode;
  file: ViewerFile;
  /** Private files: load the picture when the tile is on screen. */
  autoPreview?: boolean;
  className?: string;
}) {
  const t = useTranslations("review.file");
  const [open, setOpen] = useState(false);
  const [broken, setBroken] = useState(false);
  const pdf = looksPdf(file);
  const box = useRef<HTMLButtonElement>(null);
  const seen = useOnScreen(box, autoPreview && !!file.fileId && !pdf);
  const link = useQuery({
    queryKey: ["review-file-preview", file.fileId],
    queryFn: () => getFilePreviewLink(file.fileId!),
    enabled: seen,
    // Same rules as the viewer: no keeping, no retry, no refetch.
    gcTime: 0,
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  // Old uploads may answer "legacy file": their plain URL works instead.
  const privateUrl = link.data?.url ?? (link.isError ? (file.legacyUrl ?? undefined) : undefined);
  const src = file.url ?? privateUrl;
  const inline = !!src && !pdf && !broken;
  const loading = seen && link.isPending;

  return (
    <div className={cn("flex min-w-0 flex-col items-start", className)}>
      <p className="mb-2 truncate text-sm font-medium text-gray-500">{label}</p>
      <button
        ref={box}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("title", { name: file.label })}
        className="relative grid h-40 w-full place-items-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50 outline-none hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring"
      >
        {loading ? (
          <span aria-hidden className="size-full animate-pulse bg-gray-100" />
        ) : inline ? (
          // eslint-disable-next-line @next/next/no-img-element -- document photo of any host
          <img
            src={src}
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

/** True once the element has been on screen (then stays true). */
function useOnScreen(ref: React.RefObject<Element | null>, active: boolean) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!active || seen || !el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setSeen(true);
      },
      { rootMargin: "200px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, active, seen]);
  return seen;
}
