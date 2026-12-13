import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { PageBanner } from "@/components/page/page-banner";
import { RegistrationQueueCard } from "@/features/reviews/registration-queue-card";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("driverRequests");

/** Requests waiting for a decision — their own page, apart from the list (admin_plan.md R9). */
export default function DriverRequestsPage() {
  const t = useTranslations();
  // Live API only: the demo (sample sign-in) has no requests to review.
  if (!isApiAuth()) notFound();
  return (
    <div className="flex flex-col gap-5">
      <PageBanner
        title={t("nav.items.driverRequests")}
        subtitle={t("review.requests.driversBody")}
      />
      <RegistrationQueueCard />
    </div>
  );
}
