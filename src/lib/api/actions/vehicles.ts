"use server";

import { actionError, type ActionResult } from "../action-result";
import { adminFetch } from "../admin-request";
import { vehicleOf, type PlatformVehicle } from "../review-types";

/**
 * Every vehicle: `GET /vehicles` → a plain array (no paging meta). Postman
 * "06 - Admin Panel > Vehicle review > Admin lists pending vehicles". Checked
 * 12 Dec 2026: `status` filters, `search` is ignored, `GET /vehicles/:id` is
 * not deployed (404) — so the screens filter and find a vehicle here.
 */
export async function listVehiclesAction(): Promise<ActionResult<PlatformVehicle[]>> {
  try {
    const data = await adminFetch<unknown>("/vehicles");
    return { ok: true, data: (Array.isArray(data) ? data : []).map(vehicleOf) };
  } catch (error) {
    return actionError(error);
  }
}
