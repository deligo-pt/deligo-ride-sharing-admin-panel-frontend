/**
 * Driver–vehicle assignments as DeliGo's admin sees them (module 7 plan AA1):
 * read only, every fleet's. Shapes measured live 20–21 Dec 2026.
 */
import type { Paged } from "./review-types";

export const ASSIGNMENT_STATUSES = ["ACTIVE", "SUSPENDED", "TERMINATED", "REPLACED"] as const;
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number];
export const isAssignmentStatus = (v: unknown): v is AssignmentStatus =>
  (ASSIGNMENT_STATUSES as readonly unknown[]).includes(v);
/** `PENDING` (old rows) counts as closed: it never drives. */
export const isOpenAssignment = (status: string) => status === "ACTIVE" || status === "SUSPENDED";

export type AssignmentProblem = { code: string; message: string };

export type Assignment = {
  id: string;
  status: string;
  driver: { profileId: string; userId: string; name: string; email: string };
  vehicle: { id: string; plate: string; make: string; model: string; year: number | null };
  fleet: { id: string; userId: string; name: string };
  assignedAt: string | null;
  suspendedAt: string | null;
  endedAt: string | null;
  /** Why an ACTIVE pair can't take rides now; empty otherwise. */
  problems: AssignmentProblem[];
  /** Reasons that don't stop it (a pending request to leave the fleet). */
  warnings: AssignmentProblem[];
};

export type AssignmentFilter = {
  search?: string;
  status?: string;
  operatorId?: string;
  driverProfileId?: string;
  vehicleId?: string;
  page?: number;
  limit?: number;
};
export type AssignmentPage = Paged<Assignment>;

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {};
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const date = (v: unknown) => (Number.isFinite(Date.parse(str(v))) ? str(v) : null);
const fullName = (p: Raw) => [str(p.firstName), str(p.lastName)].filter(Boolean).join(" ");

export function assignmentOf(data: unknown): Assignment {
  const a = obj(data);
  const d = obj(a.driver);
  const v = obj(a.vehicle);
  const o = obj(a.operator);
  const status = str(a.status);
  // The status itself ("ASSIGNMENT_SUSPENDED"…) is shown as the status, not as a problem.
  const reasons =
    status === "ACTIVE"
      ? (Array.isArray(a.invalidityReasons) ? a.invalidityReasons : [])
          .map((r) => ({ code: str(obj(r).code), message: str(obj(r).message) }))
          .filter((r) => (r.code || r.message) && !r.code.startsWith("ASSIGNMENT_"))
      : [];
  const valid = a.isOperationallyValid !== false;
  return {
    id: str(a.id),
    status,
    driver: {
      profileId: str(d.driverProfileId) || str(a.driverProfileId),
      userId: str(d.userId),
      name: fullName(d),
      email: str(d.email),
    },
    vehicle: {
      id: str(v.id) || str(a.vehicleId),
      plate: str(v.licensePlate),
      make: str(v.brand),
      model: str(v.model),
      year: typeof v.year === "number" ? v.year : null,
    },
    fleet: {
      id: str(o.id) || str(a.operatorId) || str(a.tvdeOperatorId),
      userId: str(o.userId),
      name: str(o.tradingName) || str(o.legalCompanyName),
    },
    assignedAt: date(a.activatedAt) ?? date(a.assignedAt),
    suspendedAt: date(a.suspendedAt),
    endedAt: date(a.terminatedAt),
    problems: valid ? [] : reasons,
    warnings: valid ? reasons : [],
  };
}

/** The date of the current status: when it was suspended, ended, or assigned. */
export const sinceOf = (a: Assignment) =>
  a.status === "SUSPENDED"
    ? (a.suspendedAt ?? a.assignedAt)
    : isOpenAssignment(a.status)
      ? a.assignedAt
      : (a.endedAt ?? a.assignedAt);

export const ASSIGNMENT_EVENTS = [
  "CREATED",
  "REPLACED",
  "SUSPENDED",
  "REACTIVATED",
  "TERMINATED",
] as const;

export type AssignmentEvent = {
  id: string;
  /** As sent, so a new one still shows. */
  action: string;
  at: string | null;
  by: string;
  /** Who acted: the fleet, DeliGo, or the system (e.g. when the driver's link was suspended). */
  side: "fleet" | "deligo" | "system";
  reason: string;
};

/** Another assignment of the chain: the one this one replaced, or the one replacing it. */
export type LinkedAssignment = { id: string; at: string | null };

export type AssignmentDetail = Assignment & {
  driverLicence: string;
  notes: string;
  assignedBy: string;
  suspension: { reason: string; by: string } | null;
  ending: { reason: string; by: string } | null;
  previous: LinkedAssignment | null;
  next: LinkedAssignment | null;
  /** Newest first. */
  history: AssignmentEvent[];
};

const person = (v: unknown) => {
  const p = obj(v);
  return fullName(p) || str(p.email);
};
const linked = (v: unknown, id: unknown): LinkedAssignment | null => {
  const l = obj(v);
  const found = str(l.id) || str(id);
  return found ? { id: found, at: date(l.assignedAt) } : null;
};
const sideOf = (role: string): AssignmentEvent["side"] =>
  role === "ADMIN" || role === "SUPER_ADMIN"
    ? "deligo"
    : role === "TVDE_OPERATOR" || role === "FLEET_MANAGER"
      ? "fleet"
      : "system";

/** `GET /admin/assignments/:id`: `data.assignment`, with its history. */
export function assignmentDetailOf(data: unknown): AssignmentDetail {
  const raw = obj(obj(data).assignment ?? data);
  const a = assignmentOf(raw);
  const closed = !isOpenAssignment(a.status);
  const history = (Array.isArray(raw.history) ? raw.history : []).map((v, i): AssignmentEvent => {
    const h = obj(v);
    return {
      id: str(h.id) || String(i),
      action: str(h.action),
      at: date(h.createdAt),
      by: person(h.actor),
      side: sideOf(str(h.actorRole)),
      reason: str(h.reason),
    };
  });
  const time = (e: AssignmentEvent) => (e.at ? Date.parse(e.at) : 0);
  return {
    ...a,
    driverLicence: str(obj(raw.driver).licenseNumber),
    notes: str(raw.notes),
    assignedBy: person(raw.assignedBy),
    suspension:
      a.status === "SUSPENDED"
        ? { reason: str(raw.suspensionReason), by: person(raw.suspendedBy) }
        : null,
    ending: closed ? { reason: str(raw.terminationReason), by: person(raw.terminatedBy) } : null,
    previous: linked(raw.previousAssignment, raw.previousAssignmentId),
    next: linked(raw.replacedByAssignment, raw.replacedByAssignmentId),
    history: history.sort((x, y) => time(y) - time(x)),
  };
}

/** Where an assignment problem sits: the vehicle, the driver's documents, the driver's link, or the fleet. */
export function problemPlace(code: string): "vehicle" | "driver" | "link" | "other" {
  if (code.startsWith("VEHICLE_")) return "vehicle";
  if (code.startsWith("OPERATOR_ASSOCIATION_")) return "link";
  if (code.startsWith("DRIVER_") || code.startsWith("CRIMINAL_")) return "driver";
  return "other";
}
