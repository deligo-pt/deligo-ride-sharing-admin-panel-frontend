import { notFound } from "next/navigation";
import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { CustomerLiveDetail } from "@/features/people/customer-live-detail";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("customers");

/** One customer from the API (admin_plan.md R12). */
export default async function CustomerPage({ params }: PageProps<"/[locale]/customers/[id]">) {
  const { id } = await params;
  if (!isApiAuth()) notFound();
  return <CustomerLiveDetail id={id} />;
}
