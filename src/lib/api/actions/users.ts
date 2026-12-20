"use server";

import { ServiceError } from "@/lib/service-error";
import { actionError, type ActionResult } from "../action-result";
import { adminFetchPage, pageOf, queryOf, seg } from "../admin-request";
import {
  ACCOUNT_STATUSES,
  platformUserOf,
  statusChangeBody,
  statusChangeResultOf,
  type Paged,
  type PlatformUser,
  type StatusChange,
  type StatusChangeResult,
  type UserRole,
} from "../review-types";
import { statusChangeScope } from "../step-up";
import { adminFetchStepUp } from "../step-up-request";

/**
 * Platform accounts, guide §8: `GET /users?role=&status=&page=&limit=` →
 * `data.users[]` + `meta`. `role` accepts only DRIVER or CUSTOMER (without
 * it every role comes back, without the role profiles). The API has no
 * search and no `GET /users/:id` (both checked 12 Dec 2026). Postman
 * "06 - Admin Panel > Users > List users (Drivers first)".
 */
export async function listUsersAction(
  filter: { role?: "DRIVER" | "CUSTOMER"; status?: string; page?: number; limit?: number } = {},
): Promise<ActionResult<Paged<PlatformUser>>> {
  try {
    const role = filter.role === "DRIVER" || filter.role === "CUSTOMER" ? filter.role : undefined;
    const status = (ACCOUNT_STATUSES as readonly string[]).includes(filter.status ?? "")
      ? filter.status
      : undefined;
    const q = queryOf({ role, status, ...pageOf(filter.page, filter.limit, 100) });
    return { ok: true, data: await adminFetchPage(`/users${q}`, "users", platformUserOf) };
  } catch (error) {
    return actionError(error);
  }
}

/**
 * Suspend (`SUSPENDED`), reactivate (`ACTIVE`) or deactivate (`DEACTIVATED`)
 * any account, doc 03 admin guide §3: `PATCH /users/:id/status`,
 * body `{ status, reason? }` (reason ≤ 500). Suspend / deactivate end every
 * session of that user at once. Postman "06 - Admin Panel > Users > Suspend
 * the new Customer (review action)" / "Reactivate the new Customer".
 *
 * Errors (see `statusErrorKind`): 400 already in that status or a pending
 * account set ACTIVE; 403 own account / other admin / last super admin /
 * missing permission; 404; 422. When the API wants step-up, `role` decides
 * the scope (a wrong role only means a token the API refuses).
 */
export async function changeUserStatusAction(
  userId: string,
  status: StatusChange,
  options: { role: UserRole; reason?: string },
): Promise<ActionResult<StatusChangeResult>> {
  try {
    const body = statusChangeBody(status, options.reason);
    if (body === "badStatus") throw new ServiceError("VALIDATION", "Unknown status", "status");
    if (body === "reasonTooLong")
      throw new ServiceError("VALIDATION", "Reason must be 500 characters or fewer", "reason");
    const data = await adminFetchStepUp(
      `/users/${seg(userId)}/status`,
      statusChangeScope(options.role, status),
      { method: "PATCH", body },
    );
    return { ok: true, data: statusChangeResultOf(data) };
  } catch (error) {
    return actionError(error);
  }
}
