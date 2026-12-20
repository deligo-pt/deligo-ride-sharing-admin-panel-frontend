"use server";

import { ServiceError } from "@/lib/service-error";
import { actionError, type ActionResult } from "../action-result";
import { adminFetchPage, pageOf, queryOf, seg } from "../admin-request";
import {
  isoDateOf,
  licenceExpiryResultOf,
  operatorApplicantOf,
  reasonProblem,
  type LicenceExpiryResult,
  type OperatorApplicant,
  type Paged,
} from "../review-types";
import { adminFetchStepUp } from "../step-up-request";

/**
 * TVDE operator (fleet manager) review, guide §7. Postman
 * "06 - Admin Panel > KYC and onboarding review": "Pending KYC reviews - TVDE_OPERATOR",
 * "Approve the new TVDE Operator", "Record the Operator IMT licence expiry".
 * Operators are reviewed as a whole: accept or reject the user.
 */

export async function listOperatorApplicantsAction(
  page?: number,
  limit?: number,
): Promise<ActionResult<Paged<OperatorApplicant>>> {
  try {
    const q = queryOf({ role: "TVDE_OPERATOR", ...pageOf(page, limit, 20) });
    return {
      ok: true,
      data: await adminFetchPage(`/kyc/pending${q}`, "items", operatorApplicantOf),
    };
  } catch (error) {
    return actionError(error);
  }
}

/** PATCH /kyc/:userId/accept-user → operator APPROVED, account ACTIVE. */
export async function acceptOperatorAction(userId: string): Promise<ActionResult<null>> {
  try {
    await adminFetchStepUp(`/kyc/${seg(userId)}/accept-user`, "ACCOUNT_SECURITY_CHANGE", {
      method: "PATCH",
    });
    return { ok: true, data: null };
  } catch (error) {
    return actionError(error);
  }
}

/** PATCH /kyc/:userId/reject-user → operator REJECTED; the reason is shown to the applicant. */
export async function rejectOperatorAction(
  userId: string,
  reason: string,
): Promise<ActionResult<null>> {
  try {
    if (reasonProblem(reason))
      throw new ServiceError("VALIDATION", "Reason must be 5–500 characters", "reason");
    await adminFetchStepUp(`/kyc/${seg(userId)}/reject-user`, "ACCOUNT_SECURITY_CHANGE", {
      method: "PATCH",
      body: { rejectionReason: reason.trim() },
    });
    return { ok: true, data: null };
  } catch (error) {
    return actionError(error);
  }
}

/** PATCH /kyc/operators/:userId/licence-expiry with a `YYYY-MM-DD` day. */
export async function setOperatorLicenceExpiryAction(
  userId: string,
  day: string,
): Promise<ActionResult<LicenceExpiryResult>> {
  try {
    const licenceExpiresAt = isoDateOf(day);
    if (!licenceExpiresAt) throw new ServiceError("VALIDATION", "Invalid date", "licenceExpiresAt");
    const data = await adminFetchStepUp<unknown>(
      `/kyc/operators/${seg(userId)}/licence-expiry`,
      "ACCOUNT_SECURITY_CHANGE",
      {
        method: "PATCH",
        body: { licenceExpiresAt },
      },
    );
    return { ok: true, data: licenceExpiryResultOf(data) };
  } catch (error) {
    return actionError(error);
  }
}
