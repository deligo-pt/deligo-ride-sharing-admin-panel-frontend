"use server";

import { ServiceError } from "@/lib/service-error";
import { actionError, type ActionResult } from "../action-result";
import { adminFetch, adminFetchPage, pageOf, queryOf } from "../admin-request";
import { uuidOr } from "../association-types";
import {
  assignmentDetailOf,
  assignmentOf,
  isAssignmentStatus,
  type AssignmentDetail,
  type AssignmentFilter,
  type AssignmentPage,
} from "../assignment-types";

/**
 * `GET /admin/assignments?status=&search=&operatorId=&driverProfileId=&vehicleId=&page=&limit=`.
 * Postman "06 - Admin Panel > Part 8 - Admin Assignment Oversight > Admin lists
 * assignments". The API answers 422 to a wrong value: those are left out here.
 */
export async function listAssignmentsAction(
  filter: AssignmentFilter = {},
): Promise<ActionResult<AssignmentPage>> {
  try {
    const q = queryOf({
      status: isAssignmentStatus(filter.status) ? filter.status : undefined,
      search: filter.search?.trim().slice(0, 120) || undefined,
      operatorId: uuidOr(filter.operatorId),
      driverProfileId: uuidOr(filter.driverProfileId),
      vehicleId: uuidOr(filter.vehicleId),
      ...pageOf(filter.page, filter.limit, 20),
    });
    return {
      ok: true,
      data: await adminFetchPage(`/admin/assignments${q}`, "assignments", assignmentOf),
    };
  } catch (error) {
    return actionError(error);
  }
}

/**
 * `GET /admin/assignments/:id` with its history (same folder > "Admin gets
 * assignment detail"). The API answers 422 to an id of another shape; to an
 * admin that is simply not found.
 */
export async function getAssignmentAction(id: string): Promise<ActionResult<AssignmentDetail>> {
  try {
    const found = uuidOr(id);
    if (!found) throw new ServiceError("NOT_FOUND", "Not found");
    return { ok: true, data: assignmentDetailOf(await adminFetch(`/admin/assignments/${found}`)) };
  } catch (error) {
    return actionError(error);
  }
}
