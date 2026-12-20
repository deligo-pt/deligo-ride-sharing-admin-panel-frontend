import type { UserRole } from "./review-types";

/**
 * Step-up ("confirm it's you"), module 4 plan MA1: sensitive actions need a
 * fresh authenticator code. `POST /auth/step-up { scope, code }` gives a token
 * for one scope (5 minutes), sent as `X-Step-Up-Token`. Pure helpers, shared
 * by the server actions and the dialog.
 */
export const STEP_UP_SCOPES = [
  "SENSITIVE_DATA_ACCESS", // private document files
  "ACCOUNT_SECURITY_CHANGE", // block, suspend, deactivate, and review decisions when the API asks
  "SENSITIVE_PROFILE_UPDATE", // complete a driver registration
  "ADMIN_PERMISSION_CHANGE", // the same on an administrator
  "PRIVILEGED_ACCOUNT_DEACTIVATION", // deactivate an administrator or a fleet manager
] as const;
export type StepUpScope = (typeof STEP_UP_SCOPES)[number];

export const isStepUpScope = (v: unknown): v is StepUpScope =>
  (STEP_UP_SCOPES as readonly unknown[]).includes(v);

/** One httpOnly cookie per scope: the API refuses a token of another scope. */
export const stepUpCookie = (scope: StepUpScope) => `ride-admin-su-${scope.toLowerCase()}`;

/** The scope of a status change, by who it is for (doc 03 admin guide §3). */
export function statusChangeScope(role: UserRole, status: string): StepUpScope {
  const admin = role === "ADMIN" || role === "SUPER_ADMIN";
  if (status === "DEACTIVATED" && (admin || role === "FLEET_MANAGER"))
    return "PRIVILEGED_ACCOUNT_DEACTIVATION";
  return admin ? "ADMIN_PERMISSION_CHANGE" : "ACCOUNT_SECURITY_CHANGE";
}

type ErrorLike = { details?: Record<string, string | number> };

/** 403 AUTH_STEP_UP_REQUIRED / AUTH_STEP_UP_INVALID. */
export const isStepUpError = (error: unknown) =>
  String((error as ErrorLike | null)?.details?.apiCode ?? "").startsWith("AUTH_STEP_UP");

/** The scope to ask a code for, or null when the error is something else. */
export function stepUpScopeOf(error: unknown): StepUpScope | null {
  const scope = (error as ErrorLike | null)?.details?.stepUpScope;
  return isStepUpError(error) && isStepUpScope(scope) ? scope : null;
}
