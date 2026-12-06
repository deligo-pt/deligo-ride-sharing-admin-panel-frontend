"use server";

import { cookies } from "next/headers";
import { ServiceError, isServiceError } from "@/lib/service-error";
import { actionError, type ActionResult } from "../action-result";
import { clientIp } from "../admin-session";
import { apiFetch } from "../client";
import { ACCESS_COOKIE } from "../config";

/**
 * Admin invitations (api_plan.md A4, Auth.md §8): any admin invites a
 * regular admin, only a super-admin invites a super-admin; the invited
 * person chooses a password from the e-mailed link.
 */

export type InviteAdminInput = {
  firstName: string;
  lastName: string;
  email: string;
  role: "ADMIN" | "SUPER_ADMIN";
};

/** The API's validation path ("body.email", "email") → our field name. */
const fieldOf = (path: string | undefined) => path?.split(".").pop();

export async function inviteAdminAction(
  input: InviteAdminInput,
): Promise<ActionResult<{ email: string }>> {
  try {
    const accessToken = (await cookies()).get(ACCESS_COOKIE)?.value;
    if (!accessToken) throw new ServiceError("UNAUTHORIZED", "Not signed in");
    const email = input.email.trim().toLowerCase();
    await apiFetch("/auth/admin/create", {
      body: {
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        email,
        role: input.role,
      },
      accessToken,
      clientIp: await clientIp(),
    });
    return { ok: true, data: { email } };
  } catch (error) {
    if (!isServiceError(error)) return actionError(error);
    if (error.code === "CONFLICT")
      return actionError(new ServiceError("CONFLICT", error.message, "email", error.details));
    if (error.code === "FORBIDDEN" && /SUPER_ADMIN/i.test(error.message))
      return actionError(new ServiceError("FORBIDDEN", error.message, "superOnly", error.details));
    if (error.details?.apiCode === "EMAIL_DELIVERY_FAILED")
      return actionError(new ServiceError("NETWORK", error.message, "emailFailed", error.details));
    if (error.code === "VALIDATION")
      return actionError(
        new ServiceError("VALIDATION", error.message, fieldOf(error.field), error.details),
      );
    return actionError(error);
  }
}

/** The invitation link's page. 400 → field `invalidLink` (wrong, expired or used). */
export async function setInvitePasswordAction(input: {
  token: string;
  password: string;
}): Promise<ActionResult<null>> {
  try {
    await apiFetch("/auth/admin/set-password", {
      body: { token: input.token, password: input.password },
      clientIp: await clientIp(),
    });
    return { ok: true, data: null };
  } catch (error) {
    if (isServiceError(error) && error.code === "VALIDATION") {
      const field = fieldOf(error.field);
      if (field === "password")
        return actionError(new ServiceError("VALIDATION", error.message, "password"));
      return actionError(new ServiceError("VALIDATION", error.message, "invalidLink"));
    }
    return actionError(error);
  }
}
