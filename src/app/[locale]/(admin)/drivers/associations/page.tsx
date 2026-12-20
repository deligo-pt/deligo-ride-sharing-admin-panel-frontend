import { notFound } from "next/navigation";
import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { AssociationsList } from "@/features/associations/associations-list";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("driverAssociations");

/** Which driver works for which fleet (module 5 plan OA1). */
export default function DriverAssociationsPage() {
  // Live API only, like the review pages.
  if (!isApiAuth()) notFound();
  return <AssociationsList />;
}
