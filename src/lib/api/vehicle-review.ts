import { isServiceError } from "@/lib/service-error";
import { errorIssues } from "./errors";
import { reasonProblem, VEHICLE_DATES, vehicleDateState, type VehicleDate } from "./review-types";
import { VEHICLE_DOCUMENTS, vehicleDocumentGroups } from "./vehicle-types";
import type { VehicleDetail, VehicleDocument } from "./vehicle-types";

/**
 * Reviewing a vehicle (module 6 plan VA3): only while `PENDING_REVIEW`, only
 * its current documents. Measured on the live server, 20 Dec 2026.
 */
export const DOCUMENT_DECISIONS = ["VERIFIED", "RESUBMISSION_REQUIRED", "REJECTED"] as const;
export type DocumentDecision = (typeof DOCUMENT_DECISIONS)[number] | "UNDER_REVIEW";
export type VehicleDecision = "APPROVED" | "REJECTED";

export const inReview = (v: { status: string }) => v.status === "PENDING_REVIEW";

/** The same status again is a 400, and so is verifying a document that has ended. */
export const documentDecisions = (d: VehicleDocument, now: number) =>
  DOCUMENT_DECISIONS.filter(
    (decision) =>
      d.status !== decision &&
      !(
        decision === "VERIFIED" &&
        (d.expired || (d.expiresAt && vehicleDateState(d.expiresAt, now) === "ended"))
      ),
  );

/** Documents nobody has started on. */
export const notStarted = (v: VehicleDetail) =>
  v.documents.filter((d) => d.current && d.status === "SUBMITTED");

/** What is left before the vehicle can be approved: the four documents and the dates. */
export function approvalGaps(v: VehicleDetail, now: number) {
  const { mandatory } = vehicleDocumentGroups(v.documents);
  const documents = mandatory
    .filter(
      ({ document: d }) =>
        !d ||
        d.status !== "VERIFIED" ||
        d.expired ||
        (!!d.expiresAt && vehicleDateState(d.expiresAt, now) === "ended"),
    )
    .map((m) => m.category);
  const dates: VehicleDate[] = VEHICLE_DATES.filter((what) => {
    const at = v.until[what];
    return !!at && vehicleDateState(at, now) === "ended";
  });
  return { documents, dates };
}

type Body<T> = T | "badDecision" | "tooShort" | "tooLong";

export function documentReviewBody(
  status: unknown,
  reason: unknown,
): Body<{ status: DocumentDecision; reason?: string }> {
  if (status === "VERIFIED" || status === "UNDER_REVIEW") return { status };
  if (status !== "REJECTED" && status !== "RESUBMISSION_REQUIRED") return "badDecision";
  const text = String(reason ?? "").trim();
  return reasonProblem(text) ?? { status, reason: text };
}

export function vehicleReviewBody(
  decision: unknown,
  reason: unknown,
): Body<{ decision: VehicleDecision; reason?: string }> {
  if (decision === "APPROVED") return { decision };
  if (decision !== "REJECTED") return "badDecision";
  const text = String(reason ?? "").trim();
  return reasonProblem(text) ?? { decision, reason: text };
}

/**
 * Suspend, reinstate, deactivate, reactivate (module 6 plan VA4). Suspend
 * and deactivate need a reason; the others take a note, which is left out when
 * empty (the API refuses ""). The fleet reads both in its history.
 */
export const STATUS_ACTIONS = ["deactivate", "suspend", "reactivate", "reinstate"] as const;
export type VehicleStatusAction = (typeof STATUS_ACTIONS)[number];
const FROM: Record<VehicleStatusAction, readonly string[]> = {
  deactivate: ["PENDING_REVIEW", "APPROVED", "SUSPENDED", "EXPIRED"],
  suspend: ["APPROVED"],
  reactivate: ["DEACTIVATED"],
  reinstate: ["SUSPENDED"],
};
const REASON_ACTIONS: readonly VehicleStatusAction[] = ["suspend", "deactivate"];
export const needsReason = (action: VehicleStatusAction) => REASON_ACTIONS.includes(action);

export const statusActionsFor = (v: { status: string }) =>
  STATUS_ACTIONS.filter((a) => FROM[a].includes(v.status));

export function statusActionBody(
  action: unknown,
  text: unknown,
): Body<{ reason: string } | { note?: string }> {
  const known = STATUS_ACTIONS.find((a) => a === action);
  if (!known) return "badDecision";
  const words = String(text ?? "").trim();
  if (!needsReason(known) && !words) return {};
  const problem = reasonProblem(words);
  if (problem) return problem;
  return needsReason(known) ? { reason: words } : { note: words };
}

/** "insurance certificate" → INSURANCE_CERTIFICATE. */
export const documentCategoryOf = (name: string) =>
  VEHICLE_DOCUMENTS.find(
    (c) => c.replaceAll("_", " ").toLowerCase() === name.trim().toLowerCase(),
  ) ?? null;

const REFUSALS = {
  VEHICLE_INVALID_STATE: "changed",
  VEHICLE_DOCUMENT_NOT_CURRENT: "changed",
  VEHICLE_DOCUMENT_EXPIRED: "documentEnded",
  VEHICLE_NOT_COMPLIANT: "notCompliant",
  VEHICLE_DOCUMENTS_NOT_READY: "notCompliant",
  VEHICLE_INCOMPLETE: "incomplete",
  VEHICLE_DATA_EXPIRED: "datesEnded",
  VEHICLE_OPERATOR_NOT_APPROVED: "fleetNotApproved",
  VEHICLE_OPERATOR_REQUIRED: "noFleet",
  RBAC_PERMISSION_DENIED: "forbidden",
} as const;
export type VehicleRefusal = (typeof REFUSALS)[keyof typeof REFUSALS];

/** A refusal that is about vehicles, with the API's own list. Null = any other error. */
export function vehicleRefusal(
  error: unknown,
): { kind: VehicleRefusal; list: { path: string; message: string }[] } | null {
  if (!isServiceError(error)) return null;
  const code = String(error.details?.apiCode ?? "");
  if (!Object.hasOwn(REFUSALS, code)) return null;
  return {
    kind: REFUSALS[code as keyof typeof REFUSALS],
    // Without a path it is the sentence itself, not a list.
    list: errorIssues(error).filter((s) => s.path && s.message),
  };
}
