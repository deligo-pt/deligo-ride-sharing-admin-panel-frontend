import { endOfYmd, toYmd } from "@/lib/date-range";
import { NOTE_MAX, reasonProblem, type Paged } from "./review-types";

/**
 * Who may receive rides now (module 4 plan MA3): `/admin/driver-eligibility`.
 * The verdict is the API's; nothing here works it out. No example answer is
 * documented (19 Dec 2026), so every field past `driverProfileId`, `email`,
 * `status` and `eligible` is read defensively.
 */
export const ELIGIBILITY_STATUSES = ["ELIGIBLE", "TEMPORARILY_BLOCKED"] as const;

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
] as const;
export type EligibilityReasonCode = (typeof ELIGIBILITY_REASONS)[number];

export const isKnownReason = (code: string): code is EligibilityReasonCode =>
  (ELIGIBILITY_REASONS as readonly string[]).includes(code);

/** One thing that stops the driver. `message` is the API's English sentence, if it sent one. */
export type EligibilityReason = { code: string; message: string };

export type DriverEligibility = {
  driverProfileId: string;
  userId: string;
  name: string;
  email: string;
  phone: string;
  eligible: boolean;
  /** The API's own value, kept as sent: new ones appear without a release. */
  status: string;
  reasons: EligibilityReason[];
  calculatedAt: string | null;
};

export type EligibilityFilter = {
  eligible?: boolean;
  search?: string;
  page?: number;
  limit?: number;
};
export type EligibilityPage = Paged<DriverEligibility>;

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {};
const str = (v: unknown) => (typeof v === "string" ? v : "");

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
        ? { code: x, message: "" }
        : { code: str(obj(x).code), message: str(obj(x).message) },
    )
    .filter((r) => r.code || r.message);

/** `reasons[]` ({ code, message }) first; `reasonCodes[]` when that is missing. No problem twice. */
export function reasonsOf(reasons: unknown, reasonCodes?: unknown): EligibilityReason[] {
  const list = rawReasons(reasons);
  return mergeReasons(list.length ? list : rawReasons(reasonCodes));
}

export function driverEligibilityOf(v: unknown): DriverEligibility {
  const raw = obj(v);
  const driver = obj(raw.driver);
  const verdict = obj(raw.eligibility);
  const pick = (key: string) => str(raw[key]) || str(driver[key]);
  const email = pick("email");
  const name = `${pick("firstName")} ${pick("lastName")}`.trim() || pick("name");
  return {
    driverProfileId: pick("driverProfileId"),
    userId: pick("userId"),
    name,
    email,
    phone: pick("phone"),
    // Only an explicit `true` counts: never show a driver as able to drive by mistake.
    eligible: (raw.eligible ?? verdict.eligible) === true,
    status: (str(raw.status) || str(verdict.status)).toUpperCase(),
    reasons: reasonsOf(raw.reasons ?? verdict.reasons, raw.reasonCodes ?? verdict.reasonCodes),
    calculatedAt: str(raw.calculatedAt) || str(verdict.calculatedAt) || null,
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
  reasons: EligibilityReason[];
};

export type EligibilityAuditEntry = {
  id: string;
  at: string | null;
  action: string;
  by: string;
  reason: string;
  note: string;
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
  const second = rawReasons(verdict.canonicalReasons);
  const extra = second.length ? second : rawReasons(verdict.reasonCodes);
  return {
    ...base,
    reasons: mergeReasons(base.reasons, extra),
    codes: [...rawReasons(raw.reasons ?? verdict.reasons), ...extra].map((r) => r.code),
    overrides: (Array.isArray(raw.overrides) ? raw.overrides : []).map(eligibilityOverrideOf),
    compliance: {
      criminalRecordStatus: str(compliance.criminalRecordStatus).toUpperCase(),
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
    reasons: reasonsOf(raw.reasons, raw.reasonCodes),
  };
}

export function eligibilityAuditOf(v: unknown): EligibilityAuditEntry {
  const raw = obj(v);
  return {
    id: str(raw.id),
    at: first(raw, ...TIMES) || null,
    action: str(raw.action).toUpperCase(),
    by: personOf(raw.actor, raw.actorName, raw.performedBy, raw.createdBy, raw.actorEmail),
    reason: str(raw.reason),
    note: str(raw.note),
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

export type OverrideInput =
  | { kind: "BLOCK"; reason: string; note?: string }
  | { kind: "EXEMPTION"; reason: string; note?: string; reasonCodes: ExemptionCode[] };

/** What an exception could cover for this driver now: only reasons they actually have. */
export function exemptionOptions(d: Pick<EligibilityDetail, "codes">) {
  const has = new Set(d.codes);
  return EXEMPTION_CODES.filter((code) => has.has(code));
}

/** The request body from browser input, or what is wrong with it. Built field by field. */
export function overrideBody(input: OverrideInput) {
  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  const note = typeof input.note === "string" ? input.note.trim() : "";
  if (reasonProblem(reason)) return "reason" as const;
  if (note.length > NOTE_MAX) return "note" as const;
  const text = { reason, ...(note && { note }) };
  if (input.kind === "BLOCK") return { kind: "BLOCK" as const, ...text };
  if (input.kind !== "EXEMPTION") return "kind" as const;
  const codes: unknown = input.reasonCodes;
  const reasonCodes = EXEMPTION_CODES.filter((c) => Array.isArray(codes) && codes.includes(c));
  // Refuse rather than drop an unknown code: the admin would think it is covered.
  if (!reasonCodes.length || reasonCodes.length !== new Set(codes as unknown[]).size)
    return "reasonCodes" as const;
  return { kind: "EXEMPTION" as const, ...text, reasonCodes };
}
