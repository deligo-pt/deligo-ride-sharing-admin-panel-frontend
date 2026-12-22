import { notFound } from "next/navigation";
import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { AssignmentDetail } from "@/features/assignments/assignment-detail";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("vehicleAssignments");

/** One driver–vehicle assignment, read only (module 7 plan AA2). */
export default async function VehicleAssignmentPage({
  params,
}: PageProps<"/[locale]/vehicles/assignments/[id]">) {
  if (!isApiAuth()) notFound();
  const { id } = await params;
  return <AssignmentDetail id={id} />;
}
