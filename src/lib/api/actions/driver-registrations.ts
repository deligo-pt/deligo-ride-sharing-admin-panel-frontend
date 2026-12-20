"use server";

import { actionError, type ActionResult } from "../action-result";
import { adminFetch, adminFetchPage, pageOf, queryOf, seg } from "../admin-request";
import { adminFetchStepUp } from "../step-up-request";
import {
  REGISTRATION_METHODS,
  REGISTRATION_STATUSES,
  outcomeOf,
  registrationDetailOf,
  registrationSummaryOf,
  type Outcome,
  type Paged,
  type RegistrationDetail,
  type RegistrationSummary,
} from "../review-types";

/**
 * Driver registration review, guide §3. Postman "06 - Admin Panel > Driver
 * Registration review": "List submitted Driver registrations…", "Get the full
 * Driver registration", "Complete the Driver registration".
 */

export type RegistrationFilter = {
  status?: string;
  method?: string;
  page?: number;
  limit?: number;
};

/** `status=SUBMITTED` comes oldest first (a fair queue); other lists newest first. */
export async function listRegistrationsAction(
  filter: RegistrationFilter = {},
): Promise<ActionResult<Paged<RegistrationSummary>>> {
  try {
    const status = (REGISTRATION_STATUSES as readonly string[]).includes(filter.status ?? "")
      ? filter.status
      : undefined;
    const method = (REGISTRATION_METHODS as readonly string[]).includes(filter.method ?? "")
      ? filter.method
      : undefined;
    const q = queryOf({ status, method, ...pageOf(filter.page, filter.limit, 20) });
    return {
      ok: true,
      data: await adminFetchPage(`/driver-registrations${q}`, "items", registrationSummaryOf),
    };
  } catch (error) {
    return actionError(error);
  }
}

export async function getRegistrationAction(id: string): Promise<ActionResult<RegistrationDetail>> {
  try {
    return {
      ok: true,
      data: registrationDetailOf(await adminFetch(`/driver-registrations/${seg(id)}`)),
    };
  } catch (error) {
    return actionError(error);
  }
}

/**
 * PATCH /driver-registrations/:id/complete (no body). Needs SUBMITTED, all
 * personal + address fields and all five documents VERIFIED; 422
 * REGISTRATION_INCOMPLETE lists the gaps (`errorIssues`). Does not approve KYC.
 */
export async function completeRegistrationAction(
  id: string,
): Promise<ActionResult<{ outcome: Outcome; detail: RegistrationDetail }>> {
  try {
    const data = await adminFetchStepUp<unknown>(
      `/driver-registrations/${seg(id)}/complete`,
      "SENSITIVE_PROFILE_UPDATE",
      {
        method: "PATCH",
      },
    );
    return { ok: true, data: { outcome: outcomeOf(data), detail: registrationDetailOf(data) } };
  } catch (error) {
    return actionError(error);
  }
}
