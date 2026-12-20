"use server";

import { actionError, type ActionResult } from "../action-result";
import { adminFetch } from "../admin-request";
import { myProfileOf, type MyProfile } from "../review-types";

/**
 * The signed-in admin's own account: `GET /profile/me` (doc 03 admin guide
 * §1). Read-only: there is no admin profile update. Postman
 * "02 - Customer Panel > Profile and contacts > Get my profile" (same route,
 * any signed-in role).
 */
export async function getMyProfileAction(): Promise<ActionResult<MyProfile>> {
  try {
    return { ok: true, data: myProfileOf(await adminFetch("/profile/me")) };
  } catch (error) {
    return actionError(error);
  }
}
