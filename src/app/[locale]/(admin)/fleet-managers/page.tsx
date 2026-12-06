import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { FleetList } from "@/features/fleet/fleet-list";
import { ReviewQueueCard } from "@/features/reviews/review-queue-card";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("fleet");

export default function FleetManagersPage() {
  // Real sign-in (6 Dec 2026): approvals are live; the list stays sample data.
  if (isApiAuth())
    return (
      <div className="flex flex-col gap-6">
        <ReviewQueueCard role="TVDE_OPERATOR" />
        <FleetList />
      </div>
    );
  return <FleetList />;
}
