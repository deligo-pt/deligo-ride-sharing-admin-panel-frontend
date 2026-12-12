import { notFound } from "next/navigation";
import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { FleetLiveDetail } from "@/features/people/fleet-live-detail";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("fleet");

/** One fleet account from the API (admin_plan.md R13). */
export default async function FleetManagerPage({
  params,
}: PageProps<"/[locale]/fleet-managers/[id]">) {
  const { id } = await params;
  if (!isApiAuth()) notFound();
  return <FleetLiveDetail id={id} />;
}
