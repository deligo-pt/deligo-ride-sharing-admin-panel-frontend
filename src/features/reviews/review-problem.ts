"use client";

import { useTranslations } from "next-intl";
import { errorIssues } from "@/lib/api/errors";
import { isServiceError } from "@/lib/service-error";

/** What a review screen shows for a failed call (admin_plan.md D6, guide §9). */
export type ReviewProblem = {
  message: string;
  /** The API's reasons, e.g. the gaps of 422 REGISTRATION_INCOMPLETE. */
  issues: { path: string; message: string }[];
  /** 409: the record changed — the screen should reload it. */
  reload: boolean;
  /** 409 LEGACY_FILE: open the record's `legacyUrl` instead. */
  legacyFile: boolean;
};

const apiCode = (error: unknown) =>
  isServiceError(error) ? String(error.details?.apiCode ?? "") : "";

export function useReviewProblem() {
  const t = useTranslations("review.error");
  return (error: unknown): ReviewProblem => {
    const code = apiCode(error);
    const base = { issues: [] as ReviewProblem["issues"], reload: false, legacyFile: false };
    if (!isServiceError(error)) return { ...base, message: t("failed") };
    if (code === "STEP_UP_CANCELLED" || code.startsWith("AUTH_STEP_UP"))
      return { ...base, message: t("stepUp") };
    if (code === "LEGACY_FILE") return { ...base, message: t("legacy"), legacyFile: true };
    if (code === "PRIVATE_STORAGE_UNAVAILABLE") return { ...base, message: t("storage") };
    if (code === "REGISTRATION_INCOMPLETE")
      return { ...base, message: t("incomplete"), issues: errorIssues(error) };
    switch (error.code) {
      case "CONFLICT":
        // The API's own sentence says what is wrong (expired, newer version, suspended…).
        return { ...base, message: error.message || t("conflict"), reload: true };
      case "VALIDATION": {
        const issues = errorIssues(error);
        return {
          ...base,
          message: issues.length > 1 ? t("validation") : error.message,
          issues: issues.length > 1 ? issues : [],
        };
      }
      case "NOT_FOUND":
        return { ...base, message: t("notFound") };
      case "RATE_LIMITED":
        return { ...base, message: t("rateLimited") };
      case "FORBIDDEN":
        return { ...base, message: error.message || t("forbidden") };
      default:
        return { ...base, message: t("failed") };
    }
  };
}
