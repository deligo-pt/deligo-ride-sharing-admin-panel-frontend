import { notFound } from "next/navigation";
import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { OperatorReviewPage } from "@/features/reviews/operator-review-page";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("fleetRequests");

/** One fleet manager's application, as a full page like food's (design_plan.md X6b). */
export default async function FleetRequestPage({
  params,
}: PageProps<"/[locale]/fleet-managers/requests/[userId]">) {
  // Live API only, like the queue.
  if (!isApiAuth()) notFound();
  const { userId } = await params;
  return <OperatorReviewPage userId={decodeURIComponent(userId)} />;
}
