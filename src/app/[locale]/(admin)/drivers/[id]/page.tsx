import { notFound } from "next/navigation";
import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { DriverLiveDetail } from "@/features/people/driver-live-detail";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("drivers");

/** One driver from the API (admin_plan.md R11). */
export default async function DriverPage({ params }: PageProps<"/[locale]/drivers/[id]">) {
  const { id } = await params;
  if (!isApiAuth()) notFound();
  return <DriverLiveDetail id={id} />;
}
