import { notFound } from "next/navigation";
import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { AssignmentsList } from "@/features/assignments/assignments-list";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("vehicleAssignments");

/** Which driver drives which vehicle, every fleet's, read only (module 7 plan AA1). */
export default function VehicleAssignmentsPage() {
  // Live API only, like the associations.
  if (!isApiAuth()) notFound();
  return <AssignmentsList />;
}
