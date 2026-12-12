import { useTranslations } from "next-intl";
import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { LiveOnly } from "@/features/people/live-only";
import { PendingDocumentsCard } from "@/features/reviews/pending-documents-card";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("documents");

export default function DocumentsPage() {
  const t = useTranslations("nav.items");
  // The pending driver documents (admin_plan.md R6); live data only (R15).
  if (!isApiAuth()) return <LiveOnly title={t("documents")} />;
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-page-title">{t("documents")}</h1>
      <PendingDocumentsCard />
    </div>
  );
}
