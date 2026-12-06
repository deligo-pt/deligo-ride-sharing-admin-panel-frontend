"use client";

import { LinkIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { setInvitePassword } from "@/services/auth";
import { AuthHeading } from "./auth-heading";
import { NewPasswordForm } from "./reset-password-form";

/**
 * The admin invitation link (api_plan.md A4): `/set-password?token=…`.
 * The API checks the token only when the password is sent (no lookup
 * endpoint), so a bad link shows its error after "Save password".
 */
export function SetPasswordForm({ token }: { token: string }) {
  const t = useTranslations("auth");
  if (!token) {
    return (
      <>
        <span
          className="mb-4 grid size-12 place-items-center rounded-full bg-danger-soft text-destructive"
          aria-hidden
        >
          <LinkIcon className="size-6" />
        </span>
        <AuthHeading title={t("reset.invalidTitle")} />
        <InlineAlert tone="danger">{t("invite.invalid")}</InlineAlert>
        <div className="mt-6">
          <Button variant="ghost" asChild>
            <Link href="/login">{t("forgot.back")}</Link>
          </Button>
        </div>
      </>
    );
  }
  return (
    <>
      <AuthHeading title={t("invite.title")} subtitle={t("invite.subtitle")} />
      <NewPasswordForm
        save={(password) => setInvitePassword(token, password)}
        done="/login?invite=done"
        doneToast={t("login.notices.invited")}
        linkProblem={t("invite.invalid")}
      />
    </>
  );
}
