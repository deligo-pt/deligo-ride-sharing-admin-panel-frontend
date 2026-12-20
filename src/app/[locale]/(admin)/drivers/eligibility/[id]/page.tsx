import { notFound } from "next/navigation";
import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { EligibilityDetail } from "@/features/eligibility/eligibility-detail";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("driverEligibility");

/** One driver's ride eligibility, by driver profile id (module 4 plan MA4). */
export default async function DriverEligibilityDetailPage({
  params,
}: PageProps<"/[locale]/drivers/eligibility/[id]">) {
  const { id } = await params;
  if (!isApiAuth()) notFound();
  return <EligibilityDetail id={id} />;
}
