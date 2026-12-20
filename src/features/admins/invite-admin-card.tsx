"use client";

import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailPlus } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import * as z from "zod/mini";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { FormField } from "@/components/forms/form-field";
import { useSession } from "@/components/session/session-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useServiceMutation } from "@/hooks/queries/use-service-mutation";
import { isServiceError } from "@/lib/service-error";
import { inviteAdminByEmail } from "@/services/admins";

const ROLES = ["ADMIN", "SUPER_ADMIN"] as const;

/**
 * Invite an admin by e-mail (POST /auth/admin/create). Only a Super Admin may
 * invite (19 Dec 2026); the API can ask for a fresh authenticator code first.
 */
export function InviteAdminCard() {
  const t = useTranslations("admins");
  const tr = useTranslations();
  const { session } = useSession();
  const canInvite = session.accountRole === "SUPER_ADMIN";
  const [problem, setProblem] = useState<string | null>(null);

  const schema = useMemo(() => {
    const required = t("required");
    return z.object({
      firstName: z.string().check(z.trim(), z.minLength(1, required), z.maxLength(60)),
      lastName: z.string().check(z.trim(), z.minLength(1, required), z.maxLength(60)),
      email: z.string().check(z.trim(), z.minLength(1, required), z.email(t("emailInvalid"))),
      role: z.enum(ROLES),
    });
  }, [t]);
  type Values = z.infer<typeof schema>;

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { firstName: "", lastName: "", email: "", role: "ADMIN" },
  });
  const { register, formState, setError, reset } = form;

  const invite = useServiceMutation({
    mutationFn: inviteAdminByEmail,
    invalidate: [],
    onSuccess: ({ email }) => {
      toast.success(t("sent", { email }));
      reset();
    },
    onError: (error) => {
      if (isServiceError(error)) {
        // The admin closed the code window: the form stays as it was.
        if (error.details?.apiCode === "STEP_UP_CANCELLED") return;
        if (error.code === "CONFLICT") return setError("email", { message: t("emailTaken") });
        if (error.field === "superOnly") return setProblem(t("superOnly"));
        if (error.field === "emailFailed") return setProblem(t("emailFailed"));
        if (
          error.code === "VALIDATION" &&
          (error.field === "firstName" || error.field === "lastName" || error.field === "email")
        )
          return setError(error.field, { message: error.message });
      }
      setProblem(tr(`feedback.errors.${isServiceError(error) ? error.code : "UNKNOWN"}`));
    },
  });
  const pending = invite.isPending;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MailPlus aria-hidden className="size-4.5 text-primary" />
          {t("inviteTitle")}
        </CardTitle>
        <CardDescription>{t("inviteBody")}</CardDescription>
      </CardHeader>
      <CardContent>
        {!canInvite ? (
          <InlineAlert tone="info">{t("superOnly")}</InlineAlert>
        ) : (
          <form
            noValidate
            onSubmit={form.handleSubmit((v) => {
              setProblem(null);
              invite.mutate(v);
            })}
            className="flex flex-col gap-4"
          >
            {problem && <InlineAlert tone="danger">{problem}</InlineAlert>}
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label={t("firstName")} error={formState.errors.firstName?.message}>
                {(p) => (
                  <Input {...p} {...register("firstName")} autoComplete="off" disabled={pending} />
                )}
              </FormField>
              <FormField label={t("lastName")} error={formState.errors.lastName?.message}>
                {(p) => (
                  <Input {...p} {...register("lastName")} autoComplete="off" disabled={pending} />
                )}
              </FormField>
              <FormField label={t("email")} error={formState.errors.email?.message}>
                {(p) => (
                  <Input
                    {...p}
                    {...register("email")}
                    type="email"
                    inputMode="email"
                    autoComplete="off"
                    disabled={pending}
                  />
                )}
              </FormField>
              <FormField label={t("role")}>
                {(p) => (
                  <Controller
                    control={form.control}
                    name="role"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange} disabled={pending}>
                        <SelectTrigger id={p.id} className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ROLES.map((r) => (
                            <SelectItem key={r} value={r}>
                              {t(`role${r}`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                )}
              </FormField>
            </div>
            <Button type="submit" className="self-end max-sm:w-full" disabled={pending}>
              {pending ? t("sending") : t("submit")}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
