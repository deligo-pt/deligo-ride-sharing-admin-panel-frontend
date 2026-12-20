"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { FormField } from "@/components/forms/form-field";
import { OtpInput } from "@/components/forms/otp-input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useServiceMutation } from "@/hooks/queries/use-service-mutation";
import type { StepUpScope } from "@/lib/api/step-up";
import { isServiceError } from "@/lib/service-error";
import { confirmStepUp } from "@/services/step-up";
import { useStepUp } from "@/stores/step-up";

/**
 * "Confirm it's you": the 6-digit code the API wants before a sensitive
 * action (module 4 plan MA1). Opened by `withStepUp`, once for the whole panel.
 */
export function StepUpDialog() {
  const question = useStepUp((s) => s.question);
  return (
    <Dialog open={!!question} onOpenChange={(next) => !next && question?.settle(false)}>
      {question && (
        <DialogContent className="sm:max-w-md">
          <StepUpForm scope={question.scope} onDone={question.settle} />
        </DialogContent>
      )}
    </Dialog>
  );
}

function StepUpForm({
  scope,
  onDone,
}: {
  scope: StepUpScope;
  onDone: (confirmed: boolean) => void;
}) {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const mutation = useServiceMutation({
    mutationFn: (value: string) => confirmStepUp(scope, value),
    invalidate: [],
    onSuccess: () => {
      // Locked document pictures on the page can load now.
      if (scope === "SENSITIVE_DATA_ACCESS")
        void queryClient.invalidateQueries({ queryKey: ["review-file-preview"] });
      onDone(true);
    },
    onError: (error) => {
      setCode("");
      if (!isServiceError(error)) return setProblem(t("feedback.errors.UNKNOWN"));
      if (error.field === "code") return setProblem(t("auth.otp.app.wrong"));
      if (error.code === "RATE_LIMITED") {
        const minutes = Math.max(1, Math.ceil(Number(error.details?.retryAfter ?? 900) / 60));
        return setProblem(t("auth.stepUp.rateLimited", { minutes }));
      }
      setProblem(t(`feedback.errors.${error.code}`));
    },
  });
  const pending = mutation.isPending;

  const submit = (value: string) => {
    if (value.length < 6) return setProblem(t("auth.otp.incomplete"));
    setProblem(null);
    mutation.mutate(value);
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        // This form sits in a portal: don't let a page form around it submit too.
        event.stopPropagation();
        submit(code);
      }}
      className="flex flex-col gap-4"
      noValidate
    >
      <DialogHeader>
        <DialogTitle>{t("auth.stepUp.title")}</DialogTitle>
        <DialogDescription>{t("auth.stepUp.body")}</DialogDescription>
      </DialogHeader>
      {problem && <InlineAlert tone="danger">{problem}</InlineAlert>}
      <FormField label={t("auth.otp.label")} hint={t("auth.stepUp.hint")}>
        {(p) => (
          <OtpInput
            {...p}
            aria-invalid={problem ? true : p["aria-invalid"]}
            value={code}
            autoFocus
            disabled={pending}
            onChange={(value) => {
              setCode(value);
              setProblem(null);
              if (value.length === 6 && !pending) submit(value);
            }}
          />
        )}
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onDone(false)} disabled={pending}>
          {t("auth.stepUp.cancel")}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? t("auth.otp.verifying") : t("auth.stepUp.submit")}
        </Button>
      </DialogFooter>
    </form>
  );
}
