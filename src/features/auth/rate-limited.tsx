"use client";

import { useTranslations } from "next-intl";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { useSecondTick } from "@/lib/use-ticker";

/** Real sign-in: the API's rate limit, counting down the minutes. */
export function RateLimited({ until }: { until: number }) {
  const t = useTranslations("auth.login.errors");
  const now = useSecondTick();
  const left = now ? until - now : 60_000;
  if (left <= 0) return null;
  return (
    <InlineAlert tone="danger">
      {t("rateLimited", { minutes: Math.max(1, Math.ceil(left / 60_000)) })}
    </InlineAlert>
  );
}
