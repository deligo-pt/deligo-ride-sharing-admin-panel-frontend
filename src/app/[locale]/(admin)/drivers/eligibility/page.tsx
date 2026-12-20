import { notFound } from "next/navigation";
import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { EligibilityList } from "@/features/eligibility/eligibility-list";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("driverEligibility");

/** Who can take rides now, and why not (module 4 plan MA3). */
export default function DriverEligibilityPage() {
  // Live API only, like the review pages.
  if (!isApiAuth()) notFound();
  return <EligibilityList />;
}
