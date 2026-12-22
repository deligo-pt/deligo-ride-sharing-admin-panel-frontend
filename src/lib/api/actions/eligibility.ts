"use server";

import { actionError, type ActionResult } from "../action-result";
import { ServiceError } from "@/lib/service-error";
import { adminFetch, adminFetchPage, pageOf, queryOf, seg } from "../admin-request";
import {
  complianceBody,
  complianceProblem,
  driverEligibilityOf,
  eligibilityAuditOf,
  eligibilityDetailOf,
  eligibilityHistoryOf,
  eligibilityQueryOf,
  isAuditAction,
  isHistoryTrigger,
  overrideReasonProblem,
  recheckNoteProblem,
  overrideBody,
  type ComplianceInput,
  type DriverEligibility,
  type EligibilityAuditEntry,
  type EligibilityDetail,
  type EligibilityFilter,
  type EligibilityHistoryEntry,
  type EligibilityPage,
  type OverrideInput,
} from "../eligibility-types";
import { NOTE_MAX, type Paged } from "../review-types";

/**
 * `GET /admin/driver-eligibility?status=&reasonCode=&scope=&kycStatus=&isAvailable=&qualified=&operatorId=&eligible=&search=&page=&limit=` (≤ 100).
 * Postman "06 - Admin Panel > Part 9 - Admin Driver Eligibility Management >
 * Admin - list Driver eligibility" / "Admin - filter ineligible Drivers".
 */
export async function listDriverEligibilityAction(
  filter: EligibilityFilter = {},
): Promise<ActionResult<EligibilityPage>> {
  try {
    const q = queryOf({
      ...eligibilityQueryOf(filter ?? {}),
      ...pageOf(filter.page, filter.limit, 20),
    });
    return {
      ok: true,
      data: await adminFetchPage(`/admin/driver-eligibility${q}`, "drivers", driverEligibilityOf),
    };
  } catch (error) {
    return actionError(error);
  }
}

const base = (driverProfileId: string) => `/admin/driver-eligibility/${seg(driverProfileId)}`;
type PageArgs = { page?: number; limit?: number };

/** `GET /admin/driver-eligibility/:id` (same folder > "Admin - get Driver eligibility"). 404 unknown driver. */
export async function getDriverEligibilityAction(
  driverProfileId: string,
): Promise<ActionResult<EligibilityDetail>> {
  try {
    const detail = eligibilityDetailOf(await adminFetch(base(driverProfileId)));
    return { ok: true, data: { ...detail, driverProfileId } };
  } catch (error) {
    return actionError(error);
  }
}

/** `GET …/:id/history?trigger=` ("Admin - read eligibility history"): a row each time the verdict changed. */
export async function listEligibilityHistoryAction(
  driverProfileId: string,
  args: PageArgs & { trigger?: string } = {},
): Promise<ActionResult<Paged<EligibilityHistoryEntry>>> {
  try {
    const query = queryOf({
      trigger: isHistoryTrigger(args.trigger) ? args.trigger : undefined,
      ...pageOf(args.page, args.limit, 10),
    });
    const path = `${base(driverProfileId)}/history${query}`;
    return { ok: true, data: await adminFetchPage(path, "history", eligibilityHistoryOf) };
  } catch (error) {
    return actionError(error);
  }
}

/** `GET …/:id/audit?action=` ("Admin - read eligibility audit"): what people and the system did. */
export async function listEligibilityAuditAction(
  driverProfileId: string,
  args: PageArgs & { action?: string } = {},
): Promise<ActionResult<Paged<EligibilityAuditEntry>>> {
  try {
    const query = queryOf({
      action: isAuditAction(args.action) ? args.action : undefined,
      ...pageOf(args.page, args.limit, 10),
    });
    return {
      ok: true,
      data: await adminFetchPage(
        `${base(driverProfileId)}/audit${query}`,
        "audit",
        eligibilityAuditOf,
      ),
    };
  } catch (error) {
    return actionError(error);
  }
}

/** `POST …/:id/recheck` `{ note? }` ("Admin - recheck Driver eligibility"): the fresh verdict. */
export async function recheckEligibilityAction(
  driverProfileId: string,
  note?: string,
): Promise<ActionResult<DriverEligibility>> {
  try {
    const text = typeof note === "string" ? note.trim() : "";
    if (recheckNoteProblem(text))
      throw new ServiceError("VALIDATION", "Note must be 3 to 2000 characters", "note");
    const data = await adminFetch(`${base(driverProfileId)}/recheck`, {
      method: "POST",
      body: text ? { note: text } : {},
    });
    return { ok: true, data: driverEligibilityOf(data) };
  } catch (error) {
    return actionError(error);
  }
}

/**
 * `PATCH …/:id/compliance`: the criminal record and IMT registration an admin
 * checked; they are recorded, never uploaded. Postman "06 - Admin Panel >
 * Driver compliance verification > Record criminal record and IMT
 * verification". Returns the fresh verdict.
 */
export async function recordComplianceAction(
  driverProfileId: string,
  input: ComplianceInput,
): Promise<ActionResult<DriverEligibility>> {
  try {
    const note = typeof input.note === "string" ? input.note.trim() : "";
    if (note.length > NOTE_MAX)
      throw new ServiceError("VALIDATION", "Note must be up to 500 characters", "note");
    const problem = complianceProblem(input);
    if (problem) throw new ServiceError("VALIDATION", `Invalid compliance values: ${problem}`);
    const data = await adminFetch(`${base(driverProfileId)}/compliance`, {
      method: "PATCH",
      body: complianceBody({ ...input, note }),
    });
    return { ok: true, data: driverEligibilityOf(data) };
  } catch (error) {
    return actionError(error);
  }
}

/**
 * `POST …/:id/overrides`: BLOCK stops rides, EXEMPTION ignores the chosen
 * reasons. Same Postman folder as the list > "Admin - create manual BLOCK",
 * "Admin - create EXEMPTION". Returns the fresh verdict.
 */
export async function createOverrideAction(
  driverProfileId: string,
  input: OverrideInput,
): Promise<ActionResult<DriverEligibility>> {
  try {
    const body = overrideBody(input);
    if (typeof body === "string") throw new ServiceError("VALIDATION", `Invalid ${body}`, body);
    const data = await adminFetch(`${base(driverProfileId)}/overrides`, { method: "POST", body });
    return { ok: true, data: driverEligibilityOf(data) };
  } catch (error) {
    return actionError(error);
  }
}

/** `PATCH …/:id/overrides/:overrideId/revoke` `{ reason }` ("Admin - revoke BLOCK", "… EXEMPTION"). */
export async function revokeOverrideAction(
  driverProfileId: string,
  overrideId: string,
  reason: string,
): Promise<ActionResult<DriverEligibility>> {
  try {
    const text = typeof reason === "string" ? reason.trim() : "";
    if (overrideReasonProblem(text))
      throw new ServiceError("VALIDATION", "Reason must be 3–1000 characters", "reason");
    const data = await adminFetch(`${base(driverProfileId)}/overrides/${seg(overrideId)}/revoke`, {
      method: "PATCH",
      body: { reason: text },
    });
    return { ok: true, data: driverEligibilityOf(data) };
  } catch (error) {
    return actionError(error);
  }
}
