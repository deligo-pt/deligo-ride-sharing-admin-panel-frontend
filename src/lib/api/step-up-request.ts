import { cookies } from "next/headers";
import { ServiceError, isServiceError } from "@/lib/service-error";
import { adminFetch } from "./admin-request";
import type { ApiRequest } from "./client";
import { STEP_UP_SCOPES, isStepUpError, stepUpCookie, type StepUpScope } from "./step-up";

/**
 * `adminFetch` for an action that may need step-up: sends this scope's token
 * when there is one. Refused → the token is dropped and the error carries
 * `stepUpScope`, so the screen asks for a code and tries again. Plain server
 * module (no "use server").
 */
export async function adminFetchStepUp<T>(
  path: string,
  scope: StepUpScope,
  request: ApiRequest = {},
): Promise<T> {
  const jar = await cookies();
  const name = stepUpCookie(scope);
  const stepUpToken = jar.get(name)?.value;
  try {
    return await adminFetch<T>(path, { ...request, stepUpToken });
  } catch (error) {
    if (!isServiceError(error) || !isStepUpError(error)) throw error;
    if (stepUpToken) jar.delete(name);
    throw new ServiceError(error.code, error.message, error.field, {
      ...error.details,
      stepUpScope: scope,
    });
  }
}

/** Forgets every step-up token (sign-in and sign-out). */
export async function clearStepUp() {
  const jar = await cookies();
  for (const scope of STEP_UP_SCOPES) {
    const name = stepUpCookie(scope);
    if (jar.has(name)) jar.delete(name);
  }
}
