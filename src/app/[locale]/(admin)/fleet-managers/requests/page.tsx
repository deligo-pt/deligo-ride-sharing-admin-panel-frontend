import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { OperatorReviewCard } from "@/features/reviews/operator-review-card";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("fleetRequests");

/** Requests waiting for a decision — their own page, apart from the list (admin_plan.md R9). */
export default function FleetRequestsPage() {
  const t = useTranslations();
  // Live API only: the demo (sample sign-in) has no requests to review.
  if (!isApiAuth()) notFound();
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-page-title">{t("nav.items.fleetRequests")}</h1>
        <p className="text-muted-foreground">{t("review.requests.fleetBody")}</p>
      </div>
      <OperatorReviewCard />
    </div>
  );
}
