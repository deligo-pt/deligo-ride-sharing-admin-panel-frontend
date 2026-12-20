"use server";

import { ServiceError } from "@/lib/service-error";
import { actionError, type ActionResult } from "../action-result";
import { adminFetch, adminFetchPage, pageOf, queryOf } from "../admin-request";
import { uuidOr } from "../association-types";
import {
  fileLinkOf,
  isVehicleStatus,
  reasonProblem,
  vehicleOf,
  type FileLink,
  type Paged,
  type PlatformVehicle,
  type VehicleFilter,
} from "../review-types";
import { adminFetchStepUp } from "../step-up-request";
import {
  documentReviewBody,
  statusActionBody,
  vehicleReviewBody,
  type DocumentDecision,
  type VehicleDecision,
  type VehicleStatusAction,
} from "../vehicle-review";
import { legacyVehicleFile, vehicleDetailOf, type VehicleDetail } from "../vehicle-types";

/** Anything else is simply not a vehicle. */
function path(id: string) {
  const found = uuidOr(id);
  if (!found) throw new ServiceError("NOT_FOUND", "Not found");
  return `/vehicles/${found}`;
}

/**
 * `GET /vehicles?status=&search=&operatorId=&page=&limit=`. Postman "06 - Admin
 * Panel > Vehicle review > Admin lists pending vehicles". `search` looks in the
 * plate, make, model and VIN, not in the fleet or driver (20 Dec 2026).
 */
export async function listVehiclesAction(
  filter: VehicleFilter = {},
): Promise<ActionResult<Paged<PlatformVehicle>>> {
  try {
    const q = queryOf({
      status: isVehicleStatus(filter.status) ? filter.status : undefined,
      search: filter.search?.trim().slice(0, 100) || undefined,
      operatorId: uuidOr(filter.operatorId),
      ...pageOf(filter.page, filter.limit, 20),
    });
    return { ok: true, data: await adminFetchPage(`/vehicles${q}`, "vehicles", vehicleOf) };
  } catch (error) {
    return actionError(error);
  }
}

/** `GET /vehicles/:id` (same folder > "Admin gets vehicle detail"). */
export async function getVehicleAction(id: string): Promise<ActionResult<VehicleDetail>> {
  try {
    return { ok: true, data: vehicleDetailOf(await adminFetch(path(id))) };
  } catch (error) {
    return actionError(error);
  }
}

/**
 * `GET /vehicles/:id/documents/:documentId/download-url?reason=` (not in
 * Postman): a short-lived link to one private file. The reason (3 to 500, the
 * panel asks for 5) goes to DeliGo's log. Step-up `SENSITIVE_DATA_ACCESS`.
 */
export async function vehicleFileLinkAction(
  id: string,
  documentId: string,
  reason: string,
): Promise<ActionResult<FileLink>> {
  try {
    const vehicle = path(id);
    const document = uuidOr(documentId);
    if (!document) throw new ServiceError("NOT_FOUND", "Not found");
    const text = String(reason ?? "").trim();
    const problem = reasonProblem(text);
    if (problem) throw new ServiceError("VALIDATION", problem, "reason");
    let link: FileLink;
    try {
      link = fileLinkOf(
        await adminFetchStepUp(
          `${vehicle}/documents/${document}/download-url${queryOf({ reason: text })}`,
          "SENSITIVE_DATA_ACCESS",
        ),
      );
    } catch (error) {
      if (!(error instanceof ServiceError) || error.details?.apiCode !== "LEGACY_FILE") throw error;
      link = { url: legacyVehicleFile(await adminFetch(vehicle), document), expiresAt: "" };
    }
    if (!/^https?:\/\//.test(link.url))
      throw new ServiceError("NETWORK", "No download link returned");
    return { ok: true, data: link };
  } catch (error) {
    return actionError(error);
  }
}

/**
 * `PATCH /vehicles/:id/documents/:documentId/review` (same folder > "Start
 * document review", "Verify registration document"…, "Reject document with
 * reason"). The vehicle's own status doesn't change with it.
 */
export async function reviewVehicleDocumentAction(
  id: string,
  documentId: string,
  decision: DocumentDecision,
  reason?: string,
): Promise<ActionResult<null>> {
  try {
    const document = uuidOr(documentId);
    if (!document) throw new ServiceError("NOT_FOUND", "Not found");
    const body = documentReviewBody(decision, reason);
    if (typeof body === "string") throw new ServiceError("VALIDATION", body, "reason");
    await adminFetch(`${path(id)}/documents/${document}/review`, { method: "PATCH", body });
    return { ok: true, data: null };
  } catch (error) {
    return actionError(error);
  }
}

/** `PATCH /vehicles/:id/review` (same folder > "Approve vehicle", "Reject vehicle with reason"). */
export async function reviewVehicleAction(
  id: string,
  decision: VehicleDecision,
  reason?: string,
): Promise<ActionResult<null>> {
  try {
    const body = vehicleReviewBody(decision, reason);
    if (typeof body === "string") throw new ServiceError("VALIDATION", body, "reason");
    await adminFetch(`${path(id)}/review`, { method: "PATCH", body });
    return { ok: true, data: null };
  } catch (error) {
    return actionError(error);
  }
}

/**
 * `PATCH /vehicles/:id/{deactivate,reinstate,reactivate}` (same folder > "Admin
 * reinstates / deactivates / reactivates vehicle") and `/suspend` (not in Postman).
 */
export async function vehicleStatusAction(
  id: string,
  action: VehicleStatusAction,
  text?: string,
): Promise<ActionResult<null>> {
  try {
    const body = statusActionBody(action, text);
    if (typeof body === "string") throw new ServiceError("VALIDATION", body, "reason");
    await adminFetch(`${path(id)}/${action}`, { method: "PATCH", body });
    return { ok: true, data: null };
  } catch (error) {
    return actionError(error);
  }
}
