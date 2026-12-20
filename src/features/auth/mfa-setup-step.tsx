"use client";

import { useState } from "react";
import { ArrowLeft, Copy, Download, KeyRound, QrCode } from "lucide-react";
import { useTranslations } from "next-intl";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { FormField } from "@/components/forms/form-field";
import { OtpInput } from "@/components/forms/otp-input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useServiceMutation } from "@/hooks/queries/use-service-mutation";
import { isServiceError } from "@/lib/service-error";
import { confirmMfaSetup } from "@/services/auth";
import type { MfaSetup, MfaSetupDone, SessionData } from "@/types/auth";
import { AuthHeading } from "./auth-heading";
import { RateLimited } from "./rate-limited";

/**
 * First sign-in of an admin: the authenticator key (QR code or typed), the
 * first code, then the recovery codes. The key and the codes stay in this
 * component's memory only: never stored, never logged.
 */
export function MfaSetupStep({
  setup,
  onDone,
  onBack,
}: {
  setup: MfaSetup;
  onDone: (session: SessionData) => void;
  onBack: (reason: "mfaExpired" | null) => void;
}) {
  const [done, setDone] = useState<MfaSetupDone | null>(null);
  return done ? (
    <RecoveryCodes
      codes={done.recoveryCodes}
      email={setup.email}
      onContinue={() => onDone(done.session)}
    />
  ) : (
    <ScanStep setup={setup} onDone={setDone} onBack={onBack} />
  );
}

function useCopy() {
  const t = useTranslations("auth.setup");
  return async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t("copied"));
    } catch {
      toast.error(t("copyFailed"));
    }
  };
}

function ScanStep({
  setup,
  onDone,
  onBack,
}: {
  setup: MfaSetup;
  onDone: (done: MfaSetupDone) => void;
  onBack: (reason: "mfaExpired" | null) => void;
}) {
  const t = useTranslations();
  const copy = useCopy();
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [limitedUntil, setLimitedUntil] = useState<number | null>(null);

  const confirm = useServiceMutation({
    mutationFn: (value: string) => confirmMfaSetup(setup.enrollmentToken, value),
    invalidate: [],
    onSuccess: onDone,
    onError: (error) => {
      setCode("");
      if (isServiceError(error)) {
        if (error.field === "expired") return onBack("mfaExpired");
        if (error.code === "RATE_LIMITED")
          return setLimitedUntil(Date.now() + Number(error.details?.retryAfter ?? 900) * 1000);
        if (error.field === "code") return setProblem(t("auth.otp.app.wrong"));
      }
      setProblem(t(`feedback.errors.${isServiceError(error) ? error.code : "UNKNOWN"}`));
    },
  });

  const submit = (value: string) => {
    if (value.length < 6) return setProblem(t("auth.otp.incomplete"));
    setProblem(null);
    setLimitedUntil(null);
    confirm.mutate(value);
  };

  return (
    <>
      <Icon icon={QrCode} />
      <AuthHeading
        title={t("auth.setup.title")}
        subtitle={t("auth.setup.body", { email: setup.email })}
      />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit(code);
        }}
        className="flex flex-col gap-5"
        noValidate
      >
        <Step n={1} title={t("auth.setup.install")} />
        <Step n={2} title={t("auth.setup.scan")}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            {/* Always dark on white: phones can't read an inverted code. */}
            <div className="w-fit shrink-0 rounded-xl border bg-white p-3">
              <QRCodeSVG value={setup.otpauthUrl} size={148} title={t("auth.setup.qrLabel")} />
            </div>
            <div className="flex min-w-0 flex-col items-start gap-2">
              <span className="text-caption">{t("auth.setup.manual")}</span>
              <code className="text-dense font-semibold break-words" translate="no">
                {setup.secret.match(/.{1,4}/g)?.join(" ")}
              </code>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void copy(setup.secret)}
              >
                <Copy aria-hidden />
                {t("auth.setup.copyKey")}
              </Button>
            </div>
          </div>
        </Step>
        <Step n={3} title={t("auth.setup.enter")}>
          <div className="flex flex-col gap-3">
            {problem && <InlineAlert tone="danger">{problem}</InlineAlert>}
            {limitedUntil && <RateLimited until={limitedUntil} />}
            <FormField label={t("auth.otp.label")} hint={t("auth.otp.app.hint")}>
              {(p) => (
                <OtpInput
                  {...p}
                  aria-invalid={problem ? true : p["aria-invalid"]}
                  value={code}
                  disabled={confirm.isPending}
                  onChange={(value) => {
                    setCode(value);
                    setProblem(null);
                    if (value.length === 6 && !confirm.isPending) submit(value);
                  }}
                />
              )}
            </FormField>
          </div>
        </Step>
        <Button type="submit" size="lg" className="h-10" disabled={confirm.isPending}>
          {t(confirm.isPending ? "auth.otp.verifying" : "auth.setup.submit")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="-ml-2.5 self-start"
          onClick={() => onBack(null)}
          disabled={confirm.isPending}
        >
          <ArrowLeft aria-hidden />
          {t("auth.otp.back")}
        </Button>
      </form>
    </>
  );
}

/** Shown once by the API, so the admin must say they kept them. */
function RecoveryCodes({
  codes,
  email,
  onContinue,
}: {
  codes: string[];
  email: string;
  onContinue: () => void;
}) {
  const t = useTranslations("auth.setup");
  const copy = useCopy();
  const [saved, setSaved] = useState(false);

  const download = () => {
    const url = URL.createObjectURL(
      new Blob([`${t("fileTitle", { email })}\n\n${codes.join("\n")}\n`], { type: "text/plain" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "deligo-recovery-codes.txt";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <Icon icon={KeyRound} />
      <AuthHeading title={t("codesTitle")} subtitle={t("codesBody")} />
      <div className="flex flex-col gap-4">
        <InlineAlert tone="warning">{t("codesOnce")}</InlineAlert>
        <ul
          className="grid grid-cols-1 gap-x-6 gap-y-2 rounded-xl border bg-muted/40 p-4 font-mono text-sm sm:grid-cols-2"
          translate="no"
        >
          {codes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => void copy(codes.join("\n"))}>
            <Copy aria-hidden />
            {t("copyCodes")}
          </Button>
          <Button variant="outline" size="sm" onClick={download}>
            <Download aria-hidden />
            {t("download")}
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <Checkbox
            id="codes-saved"
            checked={saved}
            onCheckedChange={(v) => setSaved(v === true)}
          />
          <Label htmlFor="codes-saved" className="text-dense font-normal">
            {t("codesSaved")}
          </Label>
        </div>
        <Button size="lg" className="h-10" disabled={!saved} onClick={onContinue}>
          {t("continue")}
        </Button>
      </div>
    </>
  );
}

function Icon({ icon: I }: { icon: typeof QrCode }) {
  return (
    <span
      className="mb-4 grid size-12 place-items-center rounded-full bg-accent text-accent-foreground"
      aria-hidden
    >
      <I className="size-6" />
    </span>
  );
}

function Step({ n, title, children }: { n: number; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span
        aria-hidden
        className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
      >
        {n}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <p className="text-dense font-medium">{title}</p>
        {children}
      </div>
    </div>
  );
}
