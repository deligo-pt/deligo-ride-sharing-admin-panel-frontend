"use server";

import { actionError, type ActionResult } from "../action-result";
import { adminFetchPage, pageOf, queryOf } from "../admin-request";
import { ACCOUNT_STATUSES, platformUserOf, type Paged, type PlatformUser } from "../review-types";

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
