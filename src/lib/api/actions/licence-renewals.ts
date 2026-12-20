"use server";

import { ServiceError } from "@/lib/service-error";
import { actionError, type ActionResult } from "../action-result";
import { adminFetch, pageOf, queryOf, seg } from "../admin-request";
import { adminFetchStepUp } from "../step-up-request";
import {
  LICENCE_RENEWAL_STATUSES,
  licenceDecisionBody,
  licenceRenewalOf,
  pagedOf,
  type ApiMeta,
  type LicenceRenewal,
  type Paged,
} from "../review-types";

/**
 * IMT licence renewals an operator asked for (plan PA4). Postman
 * "06 - Admin Panel > Operator licence renewal review": "List pending licence
 * renewals", "Approve the licence renewal". Oldest first; `data` is a plain
 * array with `meta`. `status`: PENDING (default) | APPROVED | REJECTED | SUPERSEDED.
 */
export async function listLicenceRenewalsAction(
  filter: { status?: string; page?: number; limit?: number } = {},
): Promise<ActionResult<Paged<LicenceRenewal>>> {
  try {
    const status = (LICENCE_RENEWAL_STATUSES as readonly string[]).includes(filter.status ?? "")
      ? filter.status
      : "PENDING";
    let meta: ApiMeta | null = null;
    const data = await adminFetch<unknown>(
      `/kyc/operators/licence-renewals${queryOf({ status, ...pageOf(filter.page, filter.limit, 100) })}`,
      { onMeta: (m) => (meta = m as ApiMeta | null) },
    );
    return {
      ok: true,
      data: pagedOf((Array.isArray(data) ? data : []).map(licenceRenewalOf), meta),
    };
  } catch (error) {
    return actionError(error);
  }
}

/**
 * `PATCH /kyc/operators/licence-renewals/:id/review` — approve (the asked
 * dates go onto the operator) or reject with a reason (5–500) the operator
 * sees. 404 unknown request; 409/400 when it was already decided.
 */
export async function reviewLicenceRenewalAction(
  id: string,
  decision: "APPROVED" | "REJECTED",
  reason?: string,
): Promise<ActionResult<LicenceRenewal>> {
  try {
    const body = licenceDecisionBody(decision, reason);
    if (body === "badDecision")
      throw new ServiceError("VALIDATION", "Unknown decision", "decision");
    if (body === "tooShort" || body === "tooLong")
      throw new ServiceError("VALIDATION", "Reason must be 5–500 characters", "reason");
    const data = await adminFetchStepUp(
      `/kyc/operators/licence-renewals/${seg(id)}/review`,
      "ACCOUNT_SECURITY_CHANGE",
      {
        method: "PATCH",
        body,
      },
    );
    return { ok: true, data: licenceRenewalOf(data) };
  } catch (error) {
    return actionError(error);
  }
}
