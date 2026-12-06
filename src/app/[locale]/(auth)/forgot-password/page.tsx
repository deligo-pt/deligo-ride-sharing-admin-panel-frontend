import { notFound } from "next/navigation";
import { isApiAuth } from "@/lib/api/config";
import { authMetadata } from "@/features/auth/metadata";
import { ForgotPasswordForm } from "@/features/auth/forgot-password-form";

export const generateMetadata = authMetadata("auth.forgot");

export default function ForgotPasswordPage() {
  // No forgot-password endpoint yet (api_plan.md D8): demo mode only.
  if (isApiAuth()) notFound();
  return <ForgotPasswordForm />;
}
