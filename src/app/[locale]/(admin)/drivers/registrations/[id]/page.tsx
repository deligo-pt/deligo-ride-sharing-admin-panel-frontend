import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { RegistrationReview } from "@/features/reviews/registration-review";

export const generateMetadata = moduleMetadata("drivers");

/** One driver registration on the real API (admin_plan.md R4). */
export default async function DriverRegistrationPage({
  params,
}: PageProps<"/[locale]/drivers/registrations/[id]">) {
  const { id } = await params;
  return <RegistrationReview id={id} />;
}
