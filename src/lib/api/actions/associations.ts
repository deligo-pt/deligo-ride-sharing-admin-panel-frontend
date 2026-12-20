"use server";

import { ServiceError } from "@/lib/service-error";
import { actionError, type ActionResult } from "../action-result";
import { adminFetch, adminFetchPage, pageOf, queryOf } from "../admin-request";
import {
  associationDetailOf,
  associationOf,
  isAssociationStatus,
  uuidOr,
  type AssociationDecision,
  type AssociationDetail,
  type AssociationFilter,
  type AssociationPage,
} from "../association-types";
import { reasonProblem } from "../review-types";
import { adminFetchStepUp } from "../step-up-request";

/**
 * `GET /associations?status=&search=&operatorId=&driverProfileId=&page=&limit=`.
 * Postman "06 - Admin Panel > Driver-Operator Association > Admin - list associations".
 */
export async function listAssociationsAction(
  filter: AssociationFilter = {},
): Promise<ActionResult<AssociationPage>> {
  try {
    const q = queryOf({
      status: isAssociationStatus(filter.status) ? filter.status : undefined,
      search: filter.search?.trim().slice(0, 120) || undefined,
      operatorId: uuidOr(filter.operatorId),
      driverProfileId: uuidOr(filter.driverProfileId),
      ...pageOf(filter.page, filter.limit, 20),
    });
    return {
      ok: true,
      data: await adminFetchPage(`/associations${q}`, "associations", associationOf),
    };
  } catch (error) {
    return actionError(error);
  }
}

/** The API answers 422 to an id of another shape; to an admin that is simply not found. */
function path(id: string) {
  const found = uuidOr(id);
  if (!found) throw new ServiceError("NOT_FOUND", "Not found");
  return `/associations/${found}`;
}

/** `GET /associations/:id` with `history[]` (same folder > "Admin - get B"). */
export async function getAssociationAction(id: string): Promise<ActionResult<AssociationDetail>> {
  try {
    return { ok: true, data: associationDetailOf(await adminFetch(path(id))) };
  } catch (error) {
    return actionError(error);
  }
}

/**
 * `PATCH /associations/:id/suspend` and `/terminate` `{ reason }` (same folder >
 * "Admin - force-suspend B" / "Admin - force-terminate B"). The API takes 3 to
 * 1000 characters; the panel keeps its usual 5 to 500. Step-up
 * `ACCOUNT_SECURITY_CHANGE` per the guide. 409 when the status has changed.
 */
export async function decideAssociationAction(
  id: string,
  decision: AssociationDecision,
  reason: string,
): Promise<ActionResult<null>> {
  try {
    if (decision !== "suspend" && decision !== "terminate")
      throw new ServiceError("VALIDATION", "Unknown decision", "decision");
    const problem = reasonProblem(String(reason ?? ""));
    if (problem) throw new ServiceError("VALIDATION", problem, "reason");
    await adminFetchStepUp(`${path(id)}/${decision}`, "ACCOUNT_SECURITY_CHANGE", {
      method: "PATCH",
      body: { reason: reason.trim() },
    });
    return { ok: true, data: null };
  } catch (error) {
    return actionError(error);
  }
}
