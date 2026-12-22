import { endOfYmd, toYmd } from "@/lib/date-range";
import type { Paged } from "./review-types";

/**
 * Who may receive rides now (module 4 plan MA3, module 8 plan EA1):
 * `/admin/driver-eligibility`. The verdict is the API's; nothing here works it
 * out. Fields are read defensively. Same rules as the fleet's `eligibility-view.ts`.
 */

/** The four standings (module 8 guide). Another one is shown as sent, never as "eligible". */
export const ELIGIBILITY_STATUSES = [
  "ELIGIBLE",
  "ELIGIBILITY_REVIEW",
  "NOT_ELIGIBLE",
  "TEMPORARILY_BLOCKED",
] as const;
export type EligibilityStatus = (typeof ELIGIBILITY_STATUSES)[number];
export const isEligibilityStatus = (v: unknown): v is EligibilityStatus =>
  (ELIGIBILITY_STATUSES as readonly unknown[]).includes(v);

/** How much a reason weighs (`canonicalReasons[].severity`); live 21 Dec 2026 also `TEMPORARY`. */
export const REASON_WEIGHTS = ["TEMPORARY", "BLOCKING", "REVIEW"] as const;
export type ReasonWeight = (typeof REASON_WEIGHTS)[number];
export const isReasonWeight = (v: unknown): v is ReasonWeight =>
  (REASON_WEIGHTS as readonly unknown[]).includes(v);

/** Reason codes with a translation (`eligibility.reason.<code>`): the ones the docs and Postman name. */
export const ELIGIBILITY_REASONS = [
  "DRIVER_MANUALLY_BLOCKED",
  "COMPLIANCE_RESTRICTION_ACTIVE",
  "DRIVER_ACCOUNT_NOT_ACTIVE",
  "DRIVER_ACCOUNT_SUSPENDED",
  "DRIVER_DOCUMENT_EXPIRED",
  "DRIVER_DOCUMENT_EXPIRY_MISSING",
  "DRIVING_LICENCE_EXPIRED",
  "OPERATOR_ASSOCIATION_MISSING",
  "OPERATOR_LICENCE_EXPIRY_MISSING",
  "VEHICLE_DOCUMENT_EXPIRED",
  "VEHICLE_DOCUMENT_EXPIRY_MISSING",
  "VEHICLE_DOCUMENTS_NOT_READY",
  "VEHICLE_NOT_COMPLIANT",
  // Sent by the live server (19 Dec 2026), in no doc.
  "DRIVER_DOCUMENTS_MISSING",
  "USER_NOT_ACTIVE",
  "USER_ACCOUNT_INACTIVE",
  "DRIVER_ACCOUNT_INACTIVE",
  "KYC_NOT_APPROVED",
  "IDENTITY_DOCUMENT_NOT_VERIFIED",
  "DRIVER_DOCUMENTS_PENDING",
  "DRIVER_OPERATOR_ASSOCIATION_INACTIVE",
  "VEHICLE_ASSIGNMENT_MISSING",
  "DRIVER_VEHICLE_ASSIGNMENT_MISSING",
  "REGISTRATION_INCOMPLETE",
  "PERSONAL_INFORMATION_MISSING",
  "GROUP_2_QUALIFICATION_INVALID",
  "CMTVDE_CERTIFICATE_INVALID",
  "IMT_REGISTRATION_INVALID",
  "CRIMINAL_RECORD_CHECK_REQUIRED",
  // The rest of the 23 canonical codes (module 8 reason catalog).
  "OPERATOR_NOT_APPROVED",
  "OPERATOR_LICENCE_EXPIRED",
  "OPERATOR_SUSPENDED",
  "CONTRACT_MISSING",
  "CONTRACT_EXPIRED",
  "VEHICLE_NOT_APPROVED",
  "VEHICLE_INSURANCE_EXPIRED",
  "VEHICLE_INSPECTION_EXPIRED",
  "DRIVER_VEHICLE_ASSIGNMENT_INVALID",
  "ELIGIBILITY_DATA_UNAVAILABLE",
] as const;
export type EligibilityReasonCode = (typeof ELIGIBILITY_REASONS)[number];

export const isKnownReason = (code: string): code is EligibilityReasonCode =>
  (ELIGIBILITY_REASONS as readonly string[]).includes(code);

/** One thing that stops the driver. `message` is the API's English sentence, if it sent one. */
export type EligibilityReason = {
  code: string;
  message: string;
  /** The area (`ASSIGNMENT`, `VEHICLE`…), as sent; "" for an old-style reason. */
  scope: string;
  /** "" = not sent (old-style reasons). */
  severity: string;
};

/** A block or exemption that changed this verdict (`appliedOverrides[]`). */
export type AppliedOverride = {
  id: string;
  kind: string;
  reason: string;
  reasonCodes: string[];
  expiresAt: string | null;
};

export type DriverEligibility = {
  driverProfileId: string;
  userId: string;
  name: string;
  email: string;
  phone: string;
  eligible: boolean;
  /** The API's own value, kept as sent: new ones appear without a release. */
  status: string;
  /** Eligible apart from the moment (an ongoing ride, the car type); null = not sent. */
  qualified: boolean | null;
  /** Online in the driver app now; null = not sent. */
  online: boolean | null;
  /** The driver's fleet ("" = none sent). */
  fleet: { id: string; name: string };
  /** Heaviest first. */
  reasons: EligibilityReason[];
  /** Gaps that don't stop rides. */
  warnings: EligibilityReason[];
  applied: AppliedOverride[];
  calculatedAt: string | null;
};

export type EligibilityFilter = {
  eligible?: boolean;
  status?: EligibilityStatus;
  /** A reason code (new or old name). */
  reasonCode?: string;
  scope?: FilterScope;
  kycStatus?: KycStatus;
  /** `isAvailable`. */
  online?: boolean;
  qualified?: boolean;
  /** One fleet (the TVDE operator's id). */
  operatorId?: string;
  search?: string;
  page?: number;
  limit?: number;
};

/**
 * Areas the `scope` filter accepts AND that reasons carry (live 21 Dec 2026). The
 * server also takes USER, DRIVER, REQUEST, ACTIVE_RIDE, which no reason uses, and
 * refuses the other reason areas (REGISTRATION, COMPLIANCE…) with 422.
 */
export const FILTER_SCOPES = ["DOCUMENTS", "OPERATOR", "VEHICLE", "ASSIGNMENT"] as const;
export type FilterScope = (typeof FILTER_SCOPES)[number];
export const isFilterScope = (v: unknown): v is FilterScope =>
  (FILTER_SCOPES as readonly unknown[]).includes(v);

/** Every reason area in the catalog, for names. */
export const REASON_SCOPES = [
  "ACCOUNT",
  "REGISTRATION",
  "QUALIFICATION",
  "DOCUMENTS",
  "OPERATOR",
  "CONTRACT",
  "ASSOCIATION",
  "VEHICLE",
  "ASSIGNMENT",
  "COMPLIANCE",
] as const;
export type ReasonScope = (typeof REASON_SCOPES)[number];
export const isReasonScope = (v: unknown): v is ReasonScope =>
  (REASON_SCOPES as readonly unknown[]).includes(v);

/** `kycStatus` filter values (from the server's own 422, 21 Dec 2026). */
export const KYC_STATUSES = [
  "NOT_SUBMITTED",
  "PENDING_DOCS",
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
  "SUSPENDED",
] as const;
export type KycStatus = (typeof KYC_STATUSES)[number];
export const isKycStatus = (v: unknown): v is KycStatus =>
  (KYC_STATUSES as readonly unknown[]).includes(v);

/** The 23 canonical reasons (module 8 catalog): the reason filter's choices. */
export const CANONICAL_REASONS = [
  "DRIVER_ACCOUNT_INACTIVE",
  "REGISTRATION_INCOMPLETE",
  "PERSONAL_INFORMATION_MISSING",
  "IDENTITY_DOCUMENT_NOT_VERIFIED",
  "DRIVING_LICENCE_EXPIRED",
  "GROUP_2_QUALIFICATION_INVALID",
  "CMTVDE_CERTIFICATE_INVALID",
  "IMT_REGISTRATION_INVALID",
  "CRIMINAL_RECORD_CHECK_REQUIRED",
  "OPERATOR_NOT_APPROVED",
  "OPERATOR_LICENCE_EXPIRED",
  "OPERATOR_SUSPENDED",
  "DRIVER_OPERATOR_ASSOCIATION_INACTIVE",
  "CONTRACT_MISSING",
  "CONTRACT_EXPIRED",
  "VEHICLE_NOT_APPROVED",
  "VEHICLE_DOCUMENT_EXPIRED",
  "VEHICLE_INSURANCE_EXPIRED",
  "VEHICLE_INSPECTION_EXPIRED",
  "DRIVER_VEHICLE_ASSIGNMENT_MISSING",
  "DRIVER_VEHICLE_ASSIGNMENT_INVALID",
  "COMPLIANCE_RESTRICTION_ACTIVE",
  "ELIGIBILITY_DATA_UNAVAILABLE",
] as const satisfies readonly EligibilityReasonCode[];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The list query: only values the server accepts; anything else is left out. */
export function eligibilityQueryOf(
  filter: EligibilityFilter,
): Record<string, string | boolean | undefined> {
  const out: Record<string, string | boolean | undefined> = {};
  if (typeof filter.eligible === "boolean") out.eligible = filter.eligible;
  if (isEligibilityStatus(filter.status)) out.status = filter.status;
  // Codes are A–Z, 0–9 and "_"; the server takes up to 80 characters.
  if (typeof filter.reasonCode === "string" && /^[A-Z0-9_]{1,80}$/.test(filter.reasonCode))
    out.reasonCode = filter.reasonCode;
  if (isFilterScope(filter.scope)) out.scope = filter.scope;
  if (isKycStatus(filter.kycStatus)) out.kycStatus = filter.kycStatus;
  if (typeof filter.online === "boolean") out.isAvailable = filter.online;
  if (typeof filter.qualified === "boolean") out.qualified = filter.qualified;
  if (typeof filter.operatorId === "string" && UUID.test(filter.operatorId))
    out.operatorId = filter.operatorId;
  // The server refuses a search over 120 characters.
  const search = typeof filter.search === "string" ? filter.search.trim().slice(0, 120) : "";
  if (search) out.search = search;
  return out;
}
export type EligibilityPage = Paged<DriverEligibility>;

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {};
const str = (v: unknown) => (typeof v === "string" ? v : "");
const bool = (v: unknown) => (typeof v === "boolean" ? v : null);

/**
 * The API names one problem twice: in `reasons[]` and, with another code, in
 * `canonicalReasons[]` (live, 19 Dec 2026). Second-list code → first-list code.
 */
const SAME_REASON: Record<string, string> = {
  USER_ACCOUNT_INACTIVE: "USER_NOT_ACTIVE",
  DRIVER_ACCOUNT_INACTIVE: "DRIVER_ACCOUNT_NOT_ACTIVE",
  IDENTITY_DOCUMENT_NOT_VERIFIED: "KYC_NOT_APPROVED",
  DRIVER_OPERATOR_ASSOCIATION_INACTIVE: "OPERATOR_ASSOCIATION_MISSING",
  DRIVER_VEHICLE_ASSIGNMENT_MISSING: "VEHICLE_ASSIGNMENT_MISSING",
};
const problemOf = (r: EligibilityReason) => SAME_REASON[r.code] ?? (r.code || r.message);
const sentence = (r: EligibilityReason) => r.message.trim().replace(/\.$/, "").toLowerCase();

/** The same problem: same code (or its other name), or one sentence ends with the other's ("Summary: detail"). */
function sameReason(a: EligibilityReason, b: EligibilityReason) {
  if (problemOf(a) === problemOf(b)) return true;
  const [x, y] = [sentence(a), sentence(b)];
  return !!x && !!y && (x === y || x.endsWith(`: ${y}`) || y.endsWith(`: ${x}`));
}

/** One list without repeats. Of two names for a problem, the one we can translate stays. */
export function mergeReasons(...lists: EligibilityReason[][]): EligibilityReason[] {
  const out: EligibilityReason[] = [];
  for (const r of lists.flat()) {
    const i = out.findIndex((x) => sameReason(x, r));
    const kept = out[i];
    if (!kept) out.push(r);
    else if (!isKnownReason(kept.code) && isKnownReason(r.code)) out[i] = r;
  }
  return out;
}

const rawReasons = (v: unknown): EligibilityReason[] =>
  (Array.isArray(v) ? v : [])
    .map((x) =>
      typeof x === "string"
        ? { code: x, message: "", scope: "", severity: "" }
        : {
            code: str(obj(x).code),
            message: str(obj(x).message),
            scope: str(obj(x).scope).toUpperCase(),
            severity: str(obj(x).severity).toUpperCase(),
          },
    )
    .filter((r) => r.code || r.message);

/** Temporary block, then what blocks, then an unknown weight, then what needs a review. */
const WEIGHT_ORDER: Record<string, number> = { TEMPORARY: 0, BLOCKING: 1, REVIEW: 3 };
export const byWeight = (list: EligibilityReason[]) =>
  [...list].sort((a, b) => (WEIGHT_ORDER[a.severity] ?? 2) - (WEIGHT_ORDER[b.severity] ?? 2));

/**
 * `canonicalReasons[]` is the full list (the guide: `reasons[]` can be empty while
 * the driver can't drive). The old `reasons[]`, then `reasonCodes[]`, only when it is
 * missing. No problem twice; heaviest first.
 */
export function reasonsOf(
  canonical: unknown,
  reasons?: unknown,
  reasonCodes?: unknown,
): EligibilityReason[] {
  const main = rawReasons(canonical);
  if (main.length) return byWeight(mergeReasons(main));
  const list = rawReasons(reasons);
  return byWeight(mergeReasons(list.length ? list : rawReasons(reasonCodes)));
}

function appliedOf(v: unknown): AppliedOverride[] {
  return (Array.isArray(v) ? v : []).map((x) => {
    const raw = obj(x);
    return {
      id: str(raw.id),
      kind: str(raw.kind).toUpperCase(),
      reason: str(raw.reason),
      reasonCodes: (Array.isArray(raw.reasonCodes) ? raw.reasonCodes : []).map(str).filter(Boolean),
      expiresAt: str(raw.expiresAt) || null,
    };
  });
}

export function driverEligibilityOf(v: unknown): DriverEligibility {
  const raw = obj(v);
  const driver = obj(raw.driver);
  const verdict = obj(raw.eligibility);
  const pick = (key: string) => str(raw[key]) || str(driver[key]);
  // A list row carries the verdict itself; the detail has it under `eligibility`.
  const field = (key: string) => (key in raw ? raw[key] : verdict[key]);
  const email = pick("email");
  const name = `${pick("firstName")} ${pick("lastName")}`.trim() || pick("name");
  return {
    driverProfileId: pick("driverProfileId"),
    userId: pick("userId"),
    name,
    email,
    phone: pick("phone"),
    // Only an explicit `true` counts: never show a driver as able to drive by mistake.
    eligible: field("eligible") === true,
    status: str(field("status")).toUpperCase(),
    qualified: bool(field("qualified")),
    online: bool(field("isAvailable") ?? driver.isAvailable),
    fleet: { id: pick("operatorId"), name: pick("operatorName") },
    reasons: reasonsOf(field("canonicalReasons"), field("reasons"), field("reasonCodes")),
    warnings: mergeReasons(rawReasons(field("warnings"))),
    applied: appliedOf(field("appliedOverrides")),
    calculatedAt: str(field("calculatedAt")) || null,
  };
}

/** `DRIVER_SELFIE_MISSING` → "Driver selfie missing", for a code without a translation. */
export const humanizeCode = (code: string) =>
  code ? code.charAt(0).toUpperCase() + code.slice(1).toLowerCase().replaceAll("_", " ") : "";

// ── one driver (plan MA4) ─────────────────────────────────────────────────

/** `compliance.criminalRecordStatus`, from the API's own 422 message. */
export const CRIMINAL_RECORD_STATUSES = [
  "NOT_REQUIRED",
  "PENDING",
  "VALID",
  "EXPIRED",
  "REJECTED",
] as const;
export type CriminalRecordStatus = (typeof CRIMINAL_RECORD_STATUSES)[number];

/** `audit[].action`, also the `?action=` filter (from the API's own 422 message). */
export const AUDIT_ACTIONS = [
  "RECHECKED",
  "OVERRIDE_CREATED",
  "OVERRIDE_REVOKED",
  "OVERRIDE_EXPIRED",
  "STATUS_CHANGED",
  "COMPLIANCE_VERIFIED",
  "DISPATCH_RESTRICTED",
  "ELIGIBILITY_RESTORED",
  "PRE_DISPATCH_REJECTED",
  "REDIS_INVALIDATED",
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];
export const isAuditAction = (v: unknown): v is AuditAction =>
  (AUDIT_ACTIONS as readonly unknown[]).includes(v);

/** System events about dispatch (module 8 Part 10): their own tab. */
export const DISPATCH_ACTIONS = [
  "DISPATCH_RESTRICTED",
  "REDIS_INVALIDATED",
  "PRE_DISPATCH_REJECTED",
  "ELIGIBILITY_RESTORED",
] as const satisfies readonly AuditAction[];
export const isDispatchAction = (v: unknown) =>
  (DISPATCH_ACTIONS as readonly unknown[]).includes(v);

/** `history[].trigger`, also the `?trigger=` filter (from the server's 422, 21 Dec 2026). */
export const HISTORY_TRIGGERS = [
  "ASSIGNMENT_CHANGE",
  "VEHICLE_CHANGE",
  "ASSOCIATION_CHANGE",
  "CONTRACT_CHANGE",
  "OPERATOR_CHANGE",
  "DOCUMENT_REVIEW",
  "KYC_REVIEW",
  "REGISTRATION_CHANGE",
  "USER_STATUS_CHANGE",
  "OVERRIDE_CHANGE",
  "EXPIRY_SWEEP",
  "MANUAL_CHECK",
  "AVAILABILITY_REQUEST",
  "DISPATCH_DISCOVERY",
  "SCHEDULED_DISPATCH",
  "DISPATCH_CHECK",
  "RIDE_ACCEPTANCE",
  "RIDE_CLOSED",
] as const;
export type HistoryTrigger = (typeof HISTORY_TRIGGERS)[number];
export const isHistoryTrigger = (v: unknown): v is HistoryTrigger =>
  (HISTORY_TRIGGERS as readonly unknown[]).includes(v);

/** The recheck note: none, or 3–2000 characters (module 8 guide; live 422 outside). */
export const RECHECK_NOTE_MIN = 3;
export const RECHECK_NOTE_MAX = 2000;
export const recheckNoteProblem = (text: string): "short" | "long" | null => {
  const t = text.trim();
  if (!t) return null;
  return t.length < RECHECK_NOTE_MIN ? "short" : t.length > RECHECK_NOTE_MAX ? "long" : null;
};

/** An admin's decision on top of the rules: BLOCK stops rides, EXEMPTION ignores a reason. */
export type EligibilityOverride = {
  id: string;
  /** Kept as sent: BLOCK or EXEMPTION today. */
  kind: string;
  /** ACTIVE, REVOKED; EXPIRED is likely. Kept as sent. */
  status: string;
  reason: string;
  note: string;
  reasonCodes: string[];
  by: string;
  createdAt: string | null;
  /** When it took effect (defaults to when it was added). */
  startsAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  revokedBy: string;
  revokeReason: string;
};

export type EligibilityDetail = DriverEligibility & {
  /** Every code the API sent, also the ones `reasons` leaves out as repeats. */
  codes: string[];
  overrides: EligibilityOverride[];
  compliance: {
    /** "" = the API sent none. */
    criminalRecordStatus: string;
    /** When DeliGo last checked it; null = not sent. */
    criminalRecordCheckedAt: string | null;
    criminalRecordValidUntil: string | null;
    imtRegistrationExpiresAt: string | null;
  };
};

export type EligibilityHistoryEntry = {
  id: string;
  at: string | null;
  /** null = the entry doesn't say. */
  eligible: boolean | null;
  status: string;
  /** "" = not sent. */
  previousStatus: string;
  /** What caused it (`ASSIGNMENT_CHANGE`…), as sent. */
  trigger: string;
  reasons: EligibilityReason[];
};

export type EligibilityAuditEntry = {
  id: string;
  at: string | null;
  action: string;
  by: string;
  /** Done by the system, not a person (`actorRole: SYSTEM`). */
  system: boolean;
  reason: string;
  note: string;
  /** A status change (from `metadata`): "" when the row has none. */
  from: string;
  to: string;
  /** What caused it, as in history. */
  trigger: string;
  /** The ride a pre-dispatch check refused. */
  rideId: string;
};

const first = (raw: Raw, ...keys: string[]) => {
  for (const key of keys) if (str(raw[key])) return str(raw[key]);
  return "";
};
const isId = (v: string) => /^[0-9a-f-]{20,}$/i.test(v);

/** Who did it: a name or e-mail. A bare id says nothing to the reader, so it is left out. */
function personOf(...values: unknown[]): string {
  for (const v of values) {
    const raw = obj(v);
    const name =
      (typeof v === "string" ? v : "") ||
      `${str(raw.firstName)} ${str(raw.lastName)}`.trim() ||
      first(raw, "name", "email");
    if (name && !isId(name)) return name;
  }
  return "";
}

export function eligibilityOverrideOf(v: unknown): EligibilityOverride {
  const raw = obj(v);
  return {
    id: str(raw.id),
    kind: str(raw.kind).toUpperCase(),
    // `effectiveStatus` also knows about an end date that has passed.
    status: first(raw, "effectiveStatus", "status").toUpperCase(),
    reason: str(raw.reason),
    note: str(raw.note),
    reasonCodes: (Array.isArray(raw.reasonCodes) ? raw.reasonCodes : []).map(str).filter(Boolean),
    by: personOf(raw.createdBy, raw.createdByName, raw.actor),
    createdAt: str(raw.createdAt) || null,
    startsAt: str(raw.startsAt) || null,
    expiresAt: first(raw, "expiresAt", "validUntil") || null,
    revokedAt: str(raw.revokedAt) || null,
    revokedBy: personOf(raw.revokedBy, raw.revokedByName),
    revokeReason: first(raw, "revokeReason", "revokedReason", "revocationReason"),
  };
}

export function eligibilityDetailOf(v: unknown): EligibilityDetail {
  const raw = obj(v);
  const verdict = obj(raw.eligibility);
  const compliance = obj(raw.compliance);
  const base = driverEligibilityOf(v);
  const all = [
    ...rawReasons(verdict.canonicalReasons),
    ...rawReasons(verdict.reasons),
    ...rawReasons(verdict.reasonCodes),
  ];
  return {
    ...base,
    codes: [...new Set(all.map((r) => r.code).filter(Boolean))],
    overrides: (Array.isArray(raw.overrides) ? raw.overrides : []).map(eligibilityOverrideOf),
    compliance: {
      criminalRecordStatus: str(compliance.criminalRecordStatus).toUpperCase(),
      criminalRecordCheckedAt: str(compliance.criminalRecordCheckedAt) || null,
      criminalRecordValidUntil: str(compliance.criminalRecordValidUntil) || null,
      imtRegistrationExpiresAt: str(compliance.imtRegistrationExpiresAt) || null,
    },
  };
}

const TIMES = ["createdAt", "occurredAt", "calculatedAt", "evaluatedAt", "at"];

export function eligibilityHistoryOf(v: unknown): EligibilityHistoryEntry {
  const raw = obj(v);
  return {
    id: str(raw.id),
    at: first(raw, ...TIMES) || null,
    eligible: typeof raw.eligible === "boolean" ? raw.eligible : null,
    status: first(raw, "status", "newStatus", "toStatus").toUpperCase(),
    previousStatus: first(raw, "previousStatus", "fromStatus").toUpperCase(),
    trigger: str(raw.trigger).toUpperCase(),
    // History rows carry the full reasons (with weight) in `reasons[]`.
    reasons: reasonsOf(raw.canonicalReasons, raw.reasons, raw.reasonCodes),
  };
}

export function eligibilityAuditOf(v: unknown): EligibilityAuditEntry {
  const raw = obj(v);
  const meta = obj(raw.metadata);
  const status = (key: string) => {
    const value = str(meta[key]).toUpperCase();
    // The first verdict has none before it; the server writes "unknown".
    return value === "UNKNOWN" ? "" : value;
  };
  return {
    id: str(raw.id),
    at: first(raw, ...TIMES) || null,
    action: str(raw.action).toUpperCase(),
    by: personOf(raw.actor, raw.actorName, raw.performedBy, raw.createdBy, raw.actorEmail),
    system: str(raw.actorRole).toUpperCase() === "SYSTEM",
    reason: str(raw.reason),
    note: str(raw.note) || str(meta.note),
    from: status("previousStatus"),
    to: status("status"),
    trigger: str(meta.trigger).toUpperCase(),
    rideId: str(meta.rideId),
  };
}

// ── recording compliance (plan MA5) ───────────────────────────────────────

/** What the form changed; dates are "yyyy-MM-dd" Lisbon days. A field left out stays as it is. */
export type ComplianceInput = {
  criminalRecordStatus?: CriminalRecordStatus;
  criminalRecordValidUntil?: string;
  /** null withdraws the verification. */
  imtRegistrationExpiresAt?: string | null;
  note?: string;
};
export type ComplianceProblem = "nothing" | "status" | "untilMissing" | "untilPast" | "imtDate";

const isYmd = (v: unknown): v is string =>
  typeof v === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) &&
  new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);

/** The stored day for a date box, "" when there is none. */
export const complianceDay = (iso: string | null) => {
  const date = iso ? new Date(iso) : null;
  return date && !Number.isNaN(date.getTime()) ? toYmd(date) : "";
};

/**
 * The form against what is recorded → only what changed. "Valid until" always
 * travels with VALID, also when just the date moved: the API takes it only
 * next to that status. An emptied IMT date is "no change": withdrawing is its
 * own button.
 */
export function complianceChanges(
  current: EligibilityDetail["compliance"],
  form: { status: string; until: string; imt: string; note: string },
): ComplianceInput {
  const input: ComplianceInput = {};
  const status = CRIMINAL_RECORD_STATUSES.find((s) => s === form.status);
  const valid = status === "VALID";
  if (
    status &&
    (status !== current.criminalRecordStatus ||
      (valid && form.until !== complianceDay(current.criminalRecordValidUntil)))
  ) {
    input.criminalRecordStatus = status;
    if (valid) input.criminalRecordValidUntil = form.until;
  }
  if (form.imt && form.imt !== complianceDay(current.imtRegistrationExpiresAt))
    input.imtRegistrationExpiresAt = form.imt;
  if (form.note.trim()) input.note = form.note.trim();
  return input;
}

/** The first thing wrong with the changes, or null. */
export function complianceProblem(input: ComplianceInput, now = Date.now()) {
  const { criminalRecordStatus: status, criminalRecordValidUntil: until } = input;
  const imt = input.imtRegistrationExpiresAt;
  const problem = (): ComplianceProblem | null => {
    if (status === undefined && imt === undefined) return "nothing";
    if (status !== undefined && !CRIMINAL_RECORD_STATUSES.includes(status)) return "status";
    if (status === "VALID") {
      if (!isYmd(until)) return "untilMissing";
      if (Date.parse(endOfYmd(until)) <= now) return "untilPast";
    }
    if (imt !== undefined && imt !== null && !isYmd(imt)) return "imtDate";
    return null;
  };
  return problem();
}

/** The request body, built field by field from checked input. A day counts until its last moment. */
export function complianceBody(input: ComplianceInput) {
  const imt = input.imtRegistrationExpiresAt;
  return {
    ...(input.criminalRecordStatus && { criminalRecordStatus: input.criminalRecordStatus }),
    ...(input.criminalRecordStatus === "VALID" && {
      criminalRecordValidUntil: endOfYmd(input.criminalRecordValidUntil ?? ""),
    }),
    ...(imt !== undefined && { imtRegistrationExpiresAt: imt === null ? null : endOfYmd(imt) }),
    ...(input.note && { note: input.note }),
  };
}

// ── block, exception, revoke (plan MA6) ───────────────────────────────────

/** The only reasons an exception may cover (from the API's own 422 message). */
export const EXEMPTION_CODES = [
  "DRIVER_DOCUMENT_EXPIRED",
  "DRIVER_DOCUMENT_EXPIRY_MISSING",
  "VEHICLE_DOCUMENT_EXPIRED",
  "VEHICLE_DOCUMENT_EXPIRY_MISSING",
  "OPERATOR_LICENCE_EXPIRY_MISSING",
] as const;
export type ExemptionCode = (typeof EXEMPTION_CODES)[number];

/** When it starts and ends (ISO); both optional. The start defaults to now. */
type OverrideWhen = { startsAt?: string; expiresAt?: string };
export type OverrideInput =
  | ({ kind: "BLOCK"; reason: string; note?: string } & OverrideWhen)
  | ({
      kind: "EXEMPTION";
      reason: string;
      note?: string;
      reasonCodes: ExemptionCode[];
    } & OverrideWhen);

/** Module 8 guide: reason 3–1000 (also to end one); note none or 3–2000. */
export const OVERRIDE_REASON_MIN = 3;
export const OVERRIDE_REASON_MAX = 1000;
export const OVERRIDE_NOTE_MAX = 2000;
export const overrideReasonProblem = (text: string): "short" | "long" | null => {
  const t = text.trim();
  return t.length < OVERRIDE_REASON_MIN ? "short" : t.length > OVERRIDE_REASON_MAX ? "long" : null;
};
export const overrideNoteProblem = (text: string): "short" | "long" | null => {
  const t = text.trim();
  if (!t) return null;
  return t.length < OVERRIDE_REASON_MIN ? "short" : t.length > OVERRIDE_NOTE_MAX ? "long" : null;
};

/**
 * The start and end: each a real time; the end after the start, or after now
 * when there is no start (module 8 guide). `now` is passed in for the checks.
 */
export function overrideWhenProblem(
  when: OverrideWhen,
  now = Date.now(),
): "startsAt" | "expiresAt" | "order" | null {
  const time = (v: string | undefined) => (v ? Date.parse(v) : null);
  const start = time(when.startsAt);
  const end = time(when.expiresAt);
  if (start !== null && Number.isNaN(start)) return "startsAt";
  if (end !== null && Number.isNaN(end)) return "expiresAt";
  if (end !== null && end <= (start ?? now)) return "order";
  return null;
}

/** What an exception could cover for this driver now: only reasons they actually have. */
export function exemptionOptions(d: Pick<EligibilityDetail, "codes">) {
  const has = new Set(d.codes);
  return EXEMPTION_CODES.filter((code) => has.has(code));
}

/** The request body from browser input, or what is wrong with it. Built field by field. */
export function overrideBody(input: OverrideInput) {
  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  const note = typeof input.note === "string" ? input.note.trim() : "";
  if (overrideReasonProblem(reason)) return "reason" as const;
  if (overrideNoteProblem(note)) return "note" as const;
  const when = {
    startsAt: typeof input.startsAt === "string" ? input.startsAt : undefined,
    expiresAt: typeof input.expiresAt === "string" ? input.expiresAt : undefined,
  };
  if (overrideWhenProblem(when)) return "dates" as const;
  const text = {
    reason,
    ...(note && { note }),
    ...(when.startsAt && { startsAt: new Date(when.startsAt).toISOString() }),
    ...(when.expiresAt && { expiresAt: new Date(when.expiresAt).toISOString() }),
  };
  if (input.kind === "BLOCK") return { kind: "BLOCK" as const, ...text };
  if (input.kind !== "EXEMPTION") return "kind" as const;
  const codes: unknown = input.reasonCodes;
  const reasonCodes = EXEMPTION_CODES.filter((c) => Array.isArray(codes) && codes.includes(c));
  // Refuse rather than drop an unknown code: the admin would think it is covered.
  if (!reasonCodes.length || reasonCodes.length !== new Set(codes as unknown[]).size)
    return "reasonCodes" as const;
  return { kind: "EXEMPTION" as const, ...text, reasonCodes };
}
