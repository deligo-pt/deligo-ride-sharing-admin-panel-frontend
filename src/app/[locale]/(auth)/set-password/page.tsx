import { notFound } from "next/navigation";
import { isApiAuth } from "@/lib/api/config";
import { authMetadata } from "@/features/auth/metadata";
import { SetPasswordForm } from "@/features/auth/set-password-form";

export const generateMetadata = authMetadata("auth.invite");

/** The admin invitation e-mail's link (api_plan.md A4). Real sign-in only. */
export default async function SetPasswordPage({
  searchParams,
}: PageProps<"/[locale]/set-password">) {
  if (!isApiAuth()) notFound();
  const token = (await searchParams).token;
  return <SetPasswordForm token={typeof token === "string" ? token : ""} />;
}
