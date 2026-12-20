import { notFound } from "next/navigation";
import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { AssociationDetail } from "@/features/associations/association-detail";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("driverAssociations");

/** One driver–fleet association (module 5 plan OA2). */
export default async function DriverAssociationPage({
  params,
}: PageProps<"/[locale]/drivers/associations/[id]">) {
  const { id } = await params;
  if (!isApiAuth()) notFound();
  return <AssociationDetail id={id} />;
}
