import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { DriversList } from "@/features/drivers/drivers-list";
import { ReviewQueueCard } from "@/features/reviews/review-queue-card";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("drivers");

export default function DriversPage() {
  // Real sign-in (6 Dec 2026): approvals are live; the list stays sample data.
  if (isApiAuth())
    return (
      <div className="flex flex-col gap-6">
        <ReviewQueueCard role="DRIVER" />
        <DriversList />
      </div>
    );
  return <DriversList />;
}
