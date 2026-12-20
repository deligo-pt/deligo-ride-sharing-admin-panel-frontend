import type { Paged } from "./review-types";

/**
 * The link between a driver and a fleet (module 5 plan OA1): `/associations`.
 * Shape measured on the live server, 20 Dec 2026.
 */
export const ASSOCIATION_STATUSES = [
  "INVITED",
  "PENDING_ACCEPTANCE",
  "PENDING_REVIEW",
  "ACTIVE",
  "SUSPENDED",
  "TERMINATION_REQUESTED",
  "REJECTED",
  "TERMINATED",
  "PENDING", // old rows only
] as const;
export type AssociationStatus = (typeof ASSOCIATION_STATUSES)[number];
export const isAssociationStatus = (v: unknown): v is AssociationStatus =>
  (ASSOCIATION_STATUSES as readonly unknown[]).includes(v);

export const CONTRACT_STATUSES = [
  "NOT_PROVIDED",
  "DRAFT",
  "PENDING_SIGNATURE",
  "SIGNED",
  "ACTIVE",
  "EXPIRED",
  "TERMINATED",
] as const;
export type ContractStatus = (typeof CONTRACT_STATUSES)[number];
export const isContractStatus = (v: unknown): v is ContractStatus =>
  (CONTRACT_STATUSES as readonly unknown[]).includes(v);

export type Association = {
  id: string;
  /** As sent, so a new status still shows. */
  status: string;
  /** OPERATOR = the fleet invited; DRIVER = the driver asked. */
  initiatedBy: string;
  driver: { profileId: string; userId: string; name: string; email: string };
  fleet: { id: string; userId: string; name: string; city: string };
  contract: { status: string; reference: string };
  /** False only when the API says so: the fleet isn't approved or its IMT licence is missing or expired. */
  fleetOperational: boolean;
  updatedAt: string | null;
};

export type AssociationFilter = {
  status?: string;
  search?: string;
  operatorId?: string;
  driverProfileId?: string;
  page?: number;
  limit?: number;
};
export type AssociationPage = Paged<Association>;

/** Actions an admin has (guide "Admin Panel Association Oversight" §3 and §4). */
export const ASSOCIATION_DECISIONS = {
  suspend: ["ACTIVE"],
  terminate: ["ACTIVE", "SUSPENDED", "TERMINATION_REQUESTED"],
} as const satisfies Record<string, readonly AssociationStatus[]>;
export type AssociationDecision = keyof typeof ASSOCIATION_DECISIONS;
export const canDecide = (decision: AssociationDecision, status: string) =>
  (ASSOCIATION_DECISIONS[decision] as readonly string[]).includes(status);

/** History actions with a translation; any other is shown as words. */
export const ASSOCIATION_EVENTS = [
  "INVITED",
  "REQUESTED",
  "NOTIFICATION_SENT",
  "ACCEPTED",
  "CONFIRMED",
  "REJECTED",
  "CONTRACT_UPDATED",
  "SUSPENDED",
  "REINSTATED",
  "TERMINATION_REQUESTED",
  "TERMINATION_DECLINED",
  "TERMINATION_REJECTED",
  "TERMINATED",
] as const;
export type AssociationEventAction = (typeof ASSOCIATION_EVENTS)[number];
export const isAssociationEvent = (v: string): v is AssociationEventAction =>
  (ASSOCIATION_EVENTS as readonly string[]).includes(v);

export type AssociationEvent = {
  id: string;
  action: string;
  toStatus: string;
  reason: string;
  /** Name or e-mail; empty for the system. */
  by: string;
  forcedByAdmin: boolean;
  at: string | null;
};

export type AssociationDetail = Association & {
  requestedAt: string | null;
  driverConsentAt: string | null;
  fleetApprovedAt: string | null;
  activatedAt: string | null;
  rejection: { at: string | null; reason: string };
  suspension: { at: string | null; reason: string };
  termination: {
    requestedAt: string | null;
    requestedBy: string;
    requestReason: string;
    declinedAt: string | null;
    declinedReason: string;
    endedAt: string | null;
    reason: string;
  };
  contract: {
    type: string;
    startDate: string | null;
    endDate: string | null;
    signedAt: string | null;
    version: number | null;
    /** A public link (folder `association-contracts`), or null. */
    documentUrl: string | null;
  };
  history: AssociationEvent[];
};

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {};
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const date = (v: unknown) => (Number.isFinite(Date.parse(str(v))) ? str(v) : null);

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** An id from the address bar, or undefined: the API answers 422 to anything else. */
export const uuidOr = (v: unknown) => (typeof v === "string" && UUID.test(v) ? v : undefined);

export function associationOf(v: unknown): Association {
  const a = obj(v);
  const d = obj(a.driver);
  const u = obj(d.user);
  const o = obj(a.operator);
  const c = obj(a.contract);
  return {
    id: str(a.id),
    status: str(a.status),
    initiatedBy: str(a.initiatedBy),
    driver: {
      profileId: str(a.driverProfileId) || str(d.id),
      userId: str(u.id),
      name: [str(u.firstName), str(u.lastName)].filter(Boolean).join(" "),
      email: str(u.email),
    },
    fleet: {
      id: str(a.tvdeOperatorId) || str(o.id),
      userId: str(o.userId),
      name: str(o.tradingName) || str(o.legalCompanyName),
      city: str(o.city),
    },
    contract: {
      status: str(c.status) || str(a.contractStatus),
      reference: str(c.reference) || str(a.contractReference),
    },
    fleetOperational: a.operatorOperational !== false,
    updatedAt: date(a.updatedAt),
  };
}

const http = (v: unknown) => (/^https?:\/\//i.test(str(v)) ? str(v) : null);
const nameOf = (u: Raw) =>
  [str(u.firstName), str(u.lastName)].filter(Boolean).join(" ") || str(u.email);

/** `{ association }` of the detail, suspend and terminate answers. */
export function associationDetailOf(v: unknown): AssociationDetail {
  const a = obj(obj(v).association ?? v);
  const row = associationOf(a);
  const c = obj(a.contract);
  const consent = obj(a.consent);
  const s = obj(a.suspension);
  const end = obj(a.termination);
  return {
    ...row,
    requestedAt: date(a.requestedAt) ?? date(a.createdAt),
    driverConsentAt: date(consent.driverConsentAt),
    fleetApprovedAt: date(consent.operatorApprovedAt),
    activatedAt: date(consent.activatedAt),
    rejection: { at: date(a.rejectedAt), reason: str(a.rejectionReason) },
    suspension: { at: date(s.suspendedAt), reason: str(s.reason) },
    termination: {
      requestedAt: date(end.requestedAt),
      requestedBy: str(end.requestedByParty),
      requestReason: str(end.requestReason),
      declinedAt: date(end.rejectedAt),
      declinedReason: str(end.rejectionReason),
      endedAt: date(end.terminatedAt),
      reason: str(end.reason),
    },
    contract: {
      ...row.contract,
      type: str(c.type),
      startDate: date(c.startDate),
      endDate: date(c.endDate),
      signedAt: date(c.signedAt),
      version: typeof c.version === "number" ? c.version : null,
      documentUrl: http(c.documentUrl),
    },
    history: (Array.isArray(a.history) ? a.history : []).map((x) => {
      const e = obj(x);
      return {
        id: str(e.id),
        action: str(e.action),
        toStatus: str(e.toStatus),
        reason: str(e.reason),
        by: nameOf(obj(e.actor)),
        forcedByAdmin: obj(e.metadata).forcedBy === "ADMIN",
        at: date(e.createdAt),
      };
    }),
  };
}
