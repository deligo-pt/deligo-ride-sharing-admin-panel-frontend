"use server";

import { cookies } from "next/headers";
import { ServiceError, isServiceError } from "@/lib/service-error";
import { actionError, type ActionResult } from "../action-result";
import { adminFetch } from "../admin-request";
import { isStepUpScope, stepUpCookie } from "../step-up";

/**
 * `POST /auth/step-up`: a fresh authenticator code → a token for one scope,
 * kept in an httpOnly cookie for as long as it lasts; the browser never gets
 * it. A wrong or already used code (401 AUTH_MFA_INVALID) is not a lost
 * session, so it comes back as VALIDATION on `code`.
 */
export async function stepUpAction(scope: string, code: string): Promise<ActionResult<null>> {
  try {
    if (!isStepUpScope(scope)) throw new ServiceError("VALIDATION", "Unknown scope", "scope");
    if (!/^\d{6}$/.test(code))
      throw new ServiceError("VALIDATION", "The code has 6 digits", "code");
    const data = await adminFetch<{ stepUpToken?: string; expiresIn?: number } | null>(
      "/auth/step-up",
      { body: { scope, code } },
    );
    if (!data?.stepUpToken) throw new ServiceError("NETWORK", "No step-up token returned");
    (await cookies()).set(stepUpCookie(scope), data.stepUpToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: Number(data.expiresIn) > 0 ? Number(data.expiresIn) : 300,
    });
    return { ok: true, data: null };
  } catch (error) {
    if (isServiceError(error) && error.details?.apiCode === "AUTH_MFA_INVALID")
      return actionError(new ServiceError("VALIDATION", error.message, "code", error.details));
    return actionError(error);
  }
}
