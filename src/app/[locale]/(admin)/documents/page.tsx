import { useTranslations } from "next-intl";
import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { PageBanner } from "@/components/page/page-banner";
import { LiveOnly } from "@/features/people/live-only";
import { PendingDocumentsCard } from "@/features/reviews/pending-documents-card";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("documents");

export default function DocumentsPage() {
  const t = useTranslations();
  // The pending driver documents (admin_plan.md R6); live data only (R15).
  if (!isApiAuth()) return <LiveOnly title={t("nav.items.documents")} />;
  return (
    <div className="flex flex-col gap-5">
      <PageBanner title={t("nav.items.documents")} subtitle={t("review.requests.documentsBody")} />
      <PendingDocumentsCard />
    </div>
  );
}
