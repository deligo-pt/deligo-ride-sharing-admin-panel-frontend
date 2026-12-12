import { notFound } from "next/navigation";
import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { VehicleLiveDetail } from "@/features/people/vehicle-live-detail";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("vehicles");

/** One vehicle from the API (admin_plan.md R14). */
export default async function VehiclePage({ params }: PageProps<"/[locale]/vehicles/[id]">) {
  const { id } = await params;
  if (!isApiAuth()) notFound();
  return <VehicleLiveDetail id={id} />;
}
