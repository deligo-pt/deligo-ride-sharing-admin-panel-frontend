import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { PageBanner } from "@/components/page/page-banner";
import { LicenceRenewalsCard } from "@/features/reviews/licence-renewals";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("fleetLicences");

/** IMT licence renewals operators asked for — one job per page (plan PA4). */
export default function FleetLicenceRenewalsPage() {
  const t = useTranslations();
  // Live API only, like the other review pages.
  if (!isApiAuth()) notFound();
  return (
    <div className="flex flex-col gap-5">
      <PageBanner title={t("nav.items.fleetLicences")} subtitle={t("review.renewals.pageBody")} />
      <LicenceRenewalsCard />
    </div>
  );
}
