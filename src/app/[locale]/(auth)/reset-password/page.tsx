import { notFound } from "next/navigation";
import { isApiAuth } from "@/lib/api/config";
import { authMetadata } from "@/features/auth/metadata";
import { ResetPasswordForm } from "@/features/auth/reset-password-form";

export const generateMetadata = authMetadata("auth.reset");

export default async function ResetPasswordPage({
  searchParams,
}: PageProps<"/[locale]/reset-password">) {
  // No reset-password endpoint yet (api_plan.md D8): demo mode only.
  if (isApiAuth()) notFound();
  const token = (await searchParams).token;
  return <ResetPasswordForm token={typeof token === "string" ? token : ""} />;
}
