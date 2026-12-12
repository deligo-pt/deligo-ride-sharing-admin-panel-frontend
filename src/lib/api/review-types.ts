/**
 * Registration and approval review on the real API (admin_plan.md R0, guide
 * "Admin and Super Admin Panel: Reviewing Registrations"). Types the screens
 * use, and the mappers from the API's JSON. A plain module (no "use server"),
 * so `pnpm check:api` tests the mappers offline.
 *
 * Mappers read defensively: missing strings become "" or null, unknown status
 * values become "UNKNOWN" (a neutral badge), never a crash.
 */

// ── Status values (guide README §2, admin guide §3–§5) ────────────────────

export const REGISTRATION_STATUSES = ["DRAFT", "SUBMITTED", "COMPLETED", "CANCELLED"] as const;
export const REGISTRATION_METHODS = ["SELF", "OPERATOR_INVITED"] as const;
export const KYC_STATUSES = [
  "NOT_SUBMITTED",
  "PENDING_DOCS",
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
  "SUSPENDED",
] as const;
export const ACCOUNT_STATUSES = [
  "PENDING_VERIFICATION",
  "ACTIVE",
  "SUSPENDED",
  "DEACTIVATED",
] as const;
export const OPERATOR_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
  "SUSPENDED",
  "DEACTIVATED",
] as const;
/** The five private driver documents, in the order the driver app asks for them. */
export const DRIVER_DOCUMENT_TYPES = [
  "DRIVING_LICENCE",
  "IDENTITY_DOCUMENT",
  "DRIVER_SELFIE",
  "PROOF_OF_ADDRESS",
  "TAX_ID",
] as const;
/** `documents[].state` on the registration detail. */
export const DOCUMENT_STATES = [
  "VERIFIED",
  "PENDING",
  "MISSING",
  "REJECTED",
  "EXPIRED",
  "EXPIRY_MISSING",
  "RECONCILIATION_REQUIRED",
] as const;
/** A document record's `status` (one version of one document). */
export const RECORD_STATUSES = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "VERIFIED",
  "REJECTED",
  "RESUBMISSION_REQUIRED",
  "EXPIRED",
  "SUPERSEDED",
] as const;

type Unknown = "UNKNOWN";
export type RegistrationStatus = (typeof REGISTRATION_STATUSES)[number] | Unknown;
export type RegistrationMethod = (typeof REGISTRATION_METHODS)[number] | Unknown;
export type KycStatus = (typeof KYC_STATUSES)[number] | Unknown;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number] | Unknown;
export type OperatorStatus = (typeof OPERATOR_STATUSES)[number] | Unknown;
export type DriverDocumentType = (typeof DRIVER_DOCUMENT_TYPES)[number] | Unknown;
export type DocumentState = (typeof DOCUMENT_STATES)[number] | Unknown;
export type RecordStatus = (typeof RECORD_STATUSES)[number] | Unknown;

// ── Shared shapes ─────────────────────────────────────────────────────────

/** One reason from the API (`errorSources[]`, `completion.missingItems[]`). */
export type Issue = { path: string; message: string };

export type Paged<T> = {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

/** The API's `meta` on list answers. */
export type ApiMeta = {
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
  totalPage?: number;
};

/** "Applied" when something changed, "Unchanged" when the API had nothing to do. */
export type Outcome = "APPLIED" | "UNCHANGED";

// ── Driver registration (guide §3) ────────────────────────────────────────

export type RegistrationSummary = {
  id: string;
  method: RegistrationMethod;
  status: RegistrationStatus;
  submittedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  driverProfileId: string;
  driver: {
    userId: string;
    firstName: string;
    lastName: string;
    /** First + last name, or the e-mail when the driver has no name yet. */
    name: string;
    email: string;
    phone: string;
    kycStatus: KycStatus;
  };
};

export type RegistrationDetail = {
  registration: Omit<RegistrationSummary, "driverProfileId" | "driver">;
  identityLocked: boolean;
  kycStatus: KycStatus;
  accountStatus: AccountStatus;
  /** The old document-set status (`PENDING`, `APPROVED`, …), or null. */
  legacyDocumentStatus: string | null;
  personalInfo: {
    firstName: string;
    lastName: string;
    name: string;
    email: string;
    phone: string;
    profilePicture: string | null;
    dateOfBirth: string | null;
    nationality: string;
    nif: string;
    imtDriverRegistrationNumber: string;
  };
  address: {
    streetName: string;
    buildingNumber: string;
    addressLine2: string;
    postalCode: string;
    city: string;
    municipality: string;
    district: string;
    countryCode: string;
  };
  checklist: {
    personalInfoComplete: boolean;
    addressComplete: boolean;
    documentsComplete: boolean;
    missingItems: Issue[];
  };
  /** One entry per document type, in DRIVER_DOCUMENT_TYPES order. */
  documents: { type: DriverDocumentType; state: DocumentState }[];
  driverProfileId: string;
  userId: string;
  /** `ready` = Complete will succeed; `missingItems` says why not. */
  completion: { ready: boolean; missingItems: Issue[] };
};

// ── Private driver documents (guide §4) ───────────────────────────────────

export type DocumentFile = {
  id: string;
  /** `FRONT`, `BACK`, … */
  role: string;
  mimeType: string;
  sizeBytes: number;
  /** PRIVATE: ask for a download link. LEGACY: open `legacyUrl`. */
  storage: "PRIVATE" | "LEGACY";
  legacyUrl: string | null;
};

export type DocumentRecord = {
  id: string;
  driverProfileId: string;
  userId: string;
  type: DriverDocumentType;
  version: number;
  status: RecordStatus;
  isCurrent: boolean;
  isExpired: boolean;
  acceptedInReview: boolean;
  documentNumber: string | null;
  issuedAt: string | null;
  expiresAt: string | null;
  submittedAt: string | null;
  createdAt: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  files: DocumentFile[];
  reconciliationRequired: boolean;
  reconciliationReason: string | null;
};

/** A short-lived link to one private file. Use as returned; never store or log it. */
export type FileLink = { url: string; expiresAt: string | null };

// ── TVDE operator review (guide §7) ───────────────────────────────────────

export type OperatorDocument = {
  type: string;
  fileUrl: string;
  version: number | null;
  status: string;
  expiresAt: string | null;
};

export type OperatorApplicant = {
  /** The user id: what accept / reject / licence expiry / block take. */
  userId: string;
  email: string;
  name: string;
  phone: string;
  accountStatus: AccountStatus;
  createdAt: string;
  company: {
    tradingName: string;
    legalName: string;
    nif: string;
    imtLicenceNumber: string;
    licenceExpiresAt: string | null;
    contactEmail: string;
    contactPhone: string;
    status: OperatorStatus;
    submittedAt: string | null;
    photoUrl: string | null;
  };
  documents: OperatorDocument[];
};

export type LicenceExpiryResult = {
  licenceExpiresAt: string | null;
  previousLicenceExpiresAt: string | null;
  /** Shown when set (e.g. a past date blocks dispatch for the operator's drivers). */
  warning: string | null;
};

// ── Decisions ─────────────────────────────────────────────────────────────

export type KycDecisionResult = { kycStatus: KycStatus; accountStatus: AccountStatus };

/** Block / unblock: the new account status and the API's `note`, if any. */
export type BlockResult = { accountStatus: AccountStatus; note: string | null };

/** Rejection reasons: 5–500 characters (guide §4.4, §5). Notes: up to 500. */
export const REASON_MIN = 5;
export const REASON_MAX = 500;
export const NOTE_MAX = 500;

export function reasonProblem(reason: string): "tooShort" | "tooLong" | null {
  const length = reason.trim().length;
  if (length < REASON_MIN) return "tooShort";
  if (length > REASON_MAX) return "tooLong";
  return null;
}

// ── Mappers ───────────────────────────────────────────────────────────────

type Raw = Record<string, unknown>;

const obj = (v: unknown): Raw =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {};
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const strOrNull = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const num = (v: unknown, fallback = 0): number =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;
const bool = (v: unknown): boolean => v === true;

function oneOf<T extends string>(values: readonly T[], v: unknown): T | Unknown {
  const s = str(v).toUpperCase();
  return (values as readonly string[]).includes(s) ? (s as T) : "UNKNOWN";
}

const fullName = (first: string, last: string, fallback: string) =>
  `${first} ${last}`.trim() || fallback;

export function issuesOf(v: unknown): Issue[] {
  return list(v)
    .map((x) => obj(x))
    .map((x) => ({ path: str(x.path), message: str(x.message) }))
    .filter((x) => x.message);
}

export function pagedOf<T>(items: T[], meta: ApiMeta | null | undefined): Paged<T> {
  const limit = num(meta?.limit, items.length || 20);
  const total = num(meta?.total, items.length);
  return {
    items,
    page: num(meta?.page, 1),
    limit,
    total,
    totalPages: num(meta?.totalPages ?? meta?.totalPage, Math.max(1, Math.ceil(total / limit))),
  };
}

function registrationOf(raw: Raw): RegistrationDetail["registration"] {
  return {
    id: str(raw.id),
    method: oneOf(REGISTRATION_METHODS, raw.method),
    status: oneOf(REGISTRATION_STATUSES, raw.status),
    submittedAt: strOrNull(raw.submittedAt),
    completedAt: strOrNull(raw.completedAt),
    createdAt: str(raw.createdAt),
    updatedAt: str(raw.updatedAt),
  };
}

export function registrationSummaryOf(v: unknown): RegistrationSummary {
  const raw = obj(v);
  const d = obj(raw.driver);
  const firstName = str(d.firstName);
  const lastName = str(d.lastName);
  const email = str(d.email);
  return {
    ...registrationOf(raw),
    driverProfileId: str(raw.driverProfileId),
    driver: {
      userId: str(d.userId),
      firstName,
      lastName,
      name: fullName(firstName, lastName, email),
      email,
      phone: str(d.phone),
      kycStatus: oneOf(KYC_STATUSES, d.kycStatus),
    },
  };
}

export function registrationDetailOf(v: unknown): RegistrationDetail {
  const raw = obj(v);
  const p = obj(raw.personalInfo);
  const a = obj(raw.address);
  const c = obj(raw.checklist);
  const completion = obj(raw.completion);
  const firstName = str(p.firstName);
  const lastName = str(p.lastName);
  const email = str(p.email);
  const states = new Map(
    list(raw.documents).map((x) => {
      const d = obj(x);
      return [str(d.type).toUpperCase(), oneOf(DOCUMENT_STATES, d.state)] as const;
    }),
  );
  return {
    registration: registrationOf(obj(raw.registration)),
    identityLocked: bool(raw.identityLocked),
    kycStatus: oneOf(KYC_STATUSES, raw.kycStatus),
    accountStatus: oneOf(ACCOUNT_STATUSES, raw.accountStatus),
    legacyDocumentStatus: strOrNull(raw.legacyDocumentStatus),
    personalInfo: {
      firstName,
      lastName,
      name: fullName(firstName, lastName, email),
      email,
      phone: str(p.phone),
      profilePicture: strOrNull(p.profilePicture),
      dateOfBirth: strOrNull(p.dateOfBirth),
      nationality: str(p.nationality),
      nif: str(p.nif),
      imtDriverRegistrationNumber: str(p.imtDriverRegistrationNumber),
    },
    address: {
      streetName: str(a.streetName),
      buildingNumber: str(a.buildingNumber),
      addressLine2: str(a.addressLine2),
      postalCode: str(a.postalCode),
      city: str(a.city),
      municipality: str(a.municipality),
      district: str(a.district),
      countryCode: str(a.countryCode),
    },
    checklist: {
      personalInfoComplete: bool(c.personalInfoComplete),
      addressComplete: bool(c.addressComplete),
      documentsComplete: bool(c.documentsComplete),
      missingItems: issuesOf(c.missingItems),
    },
    // Always the five types, in order; a type the API left out counts as missing.
    documents: DRIVER_DOCUMENT_TYPES.map((type) => ({
      type,
      state: states.get(type) ?? "MISSING",
    })),
    driverProfileId: str(raw.driverProfileId),
    userId: str(raw.userId),
    completion: {
      ready: bool(completion.ready),
      missingItems: issuesOf(completion.missingItems),
    },
  };
}

function fileOf(v: unknown): DocumentFile {
  const f = obj(v);
  const legacyUrl = strOrNull(f.legacyUrl);
  return {
    id: str(f.id),
    role: str(f.role),
    mimeType: str(f.mimeType),
    sizeBytes: num(f.sizeBytes),
    // The pending queue sends no `storage`: its files are private (guide §4.2).
    storage: str(f.storage).toUpperCase() === "LEGACY" && legacyUrl ? "LEGACY" : "PRIVATE",
    legacyUrl,
  };
}

/** One record from the per-driver list or the pending queue (the queue sends fewer fields). */
export function documentRecordOf(
  v: unknown,
  owner?: { driverProfileId?: string; userId?: string },
) {
  const r = obj(v);
  const record: DocumentRecord = {
    id: str(r.id),
    driverProfileId: str(r.driverProfileId) || owner?.driverProfileId || "",
    userId: str(r.userId) || owner?.userId || "",
    type: oneOf(DRIVER_DOCUMENT_TYPES, r.type),
    version: num(r.version, 1),
    status: oneOf(RECORD_STATUSES, r.status),
    isCurrent: bool(r.isCurrent),
    isExpired: bool(r.isExpired),
    acceptedInReview: bool(r.acceptedInReview),
    documentNumber: strOrNull(r.documentNumber),
    issuedAt: strOrNull(r.issuedAt),
    expiresAt: strOrNull(r.expiresAt),
    submittedAt: strOrNull(r.submittedAt),
    createdAt: strOrNull(r.createdAt),
    reviewedAt: strOrNull(r.reviewedAt),
    rejectionReason: strOrNull(r.rejectionReason),
    files: list(r.files)
      .map(fileOf)
      .filter((f) => f.id || f.legacyUrl),
    reconciliationRequired: bool(r.reconciliationRequired),
    reconciliationReason: strOrNull(r.reconciliationReason),
  };
  return record;
}

/** A record that can be approved or rejected now (guide §4.4). */
export const isAwaitingReview = (r: DocumentRecord) =>
  (r.status === "SUBMITTED" || r.status === "UNDER_REVIEW") && !r.reconciliationRequired;

/**
 * Older lists may carry `private-document:<fileId>` in their `…Url` fields
 * (guide §4.3): the file id to ask a link for, or null for a normal URL.
 */
export function privateFileIdOf(value: string | null | undefined): string | null {
  const match = /^private-document:(.+)$/.exec(value ?? "");
  return match?.[1] ?? null;
}

export function fileLinkOf(v: unknown): FileLink {
  const raw = obj(v);
  return { url: str(raw.url), expiresAt: strOrNull(raw.expiresAt) };
}

export function operatorApplicantOf(v: unknown): OperatorApplicant {
  const raw = obj(v);
  const op = obj(raw.tvdeOperatorProfile);
  const email = str(raw.email);
  return {
    userId: str(raw.id),
    email,
    name: fullName(str(raw.firstName), str(raw.lastName), email),
    phone: str(raw.phone),
    accountStatus: oneOf(ACCOUNT_STATUSES, raw.status),
    createdAt: str(raw.createdAt),
    company: {
      tradingName: str(op.tradingName),
      legalName: str(op.legalCompanyName),
      nif: str(op.nif),
      imtLicenceNumber: str(op.imtLicenceNumber),
      licenceExpiresAt: strOrNull(op.licenceExpiresAt),
      contactEmail: str(op.contactEmail),
      contactPhone: str(op.contactPhone),
      status: oneOf(OPERATOR_STATUSES, op.status),
      submittedAt: strOrNull(op.submittedAt),
      photoUrl: strOrNull(op.photoUrl),
    },
    documents: list(op.documents)
      .map((x) => obj(x))
      // Only the current copy of each document (older versions say isCurrent: false).
      .filter((d) => d.isCurrent !== false)
      .map((d) => ({
        type: str(d.type) || str(d.documentType),
        fileUrl: str(d.fileUrl) || str(d.documentUrl) || str(d.url),
        version: typeof d.version === "number" ? d.version : null,
        status: str(d.status),
        expiresAt: strOrNull(d.expiresAt),
      }))
      .filter((d) => d.type),
  };
}

export function licenceExpiryResultOf(v: unknown): LicenceExpiryResult {
  const raw = obj(v);
  return {
    licenceExpiresAt: strOrNull(obj(raw.operator).licenceExpiresAt),
    previousLicenceExpiresAt: strOrNull(raw.previousLicenceExpiresAt),
    warning: strOrNull(raw.warning),
  };
}

/** `PATCH /kyc/profiles/:id/review` answers `{ document, profile }`. */
export function kycDecisionOf(v: unknown): KycDecisionResult {
  const profile = obj(obj(v).profile);
  return {
    kycStatus: oneOf(KYC_STATUSES, profile.kycStatus),
    accountStatus: oneOf(ACCOUNT_STATUSES, obj(profile.user).status),
  };
}

export function blockResultOf(v: unknown): BlockResult {
  const raw = obj(v);
  return { accountStatus: oneOf(ACCOUNT_STATUSES, raw.status), note: strOrNull(raw.note) };
}

export const outcomeOf = (v: unknown): Outcome =>
  str(obj(v).outcome).toUpperCase() === "UNCHANGED" ? "UNCHANGED" : "APPLIED";

/** A date input value (`YYYY-MM-DD`) → the ISO midnight UTC the API takes; null when invalid. */
export function isoDateOf(day: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day
    ? null
    : date.toISOString();
}

// ── Platform users: GET /users (guide §8; admin_plan.md R10–R13) ───────────

export const USER_ROLES = [
  "DRIVER",
  "CUSTOMER",
  "TVDE_OPERATOR",
  "FLEET_MANAGER",
  "ADMIN",
  "SUPER_ADMIN",
] as const;
export type UserRole = (typeof USER_ROLES)[number] | Unknown;

export type DriverVehicle = {
  brand: string;
  model: string;
  plate: string;
  type: string;
  vehicleClass: string;
  approvalStatus: string;
};

export type PlatformDriver = {
  profileId: string;
  licenceNumber: string | null;
  kycStatus: KycStatus;
  online: boolean;
  /** Only meaningful once the driver has rides (the API starts everyone at 5). */
  rating: number | null;
  rides: number;
  vehicle: DriverVehicle | null;
};

/**
 * One account from `GET /users`. `fcmToken` (a push token) is dropped here:
 * the screens never need it and it must not reach the browser.
 */
export type PlatformUser = {
  id: string;
  email: string;
  phone: string | null;
  firstName: string;
  lastName: string;
  name: string;
  role: UserRole;
  accountStatus: AccountStatus;
  /** Only with `role=DRIVER` (the API fills it only then). */
  driver: PlatformDriver | null;
  /** Only with `role=CUSTOMER`. */
  customer: PlatformCustomer | null;
};

export type PlatformCustomer = {
  profileId: string;
  /** Only once the customer has rides (the API starts everyone at 5). */
  rating: number | null;
  rides: number;
  homeAddress: string | null;
};

export function platformUserOf(v: unknown): PlatformUser {
  const raw = obj(v);
  const first = str(raw.firstName);
  const last = str(raw.lastName);
  const dp = raw.driverProfile ? obj(raw.driverProfile) : null;
  const vehicle = dp?.vehicle ? obj(dp.vehicle) : null;
  const rides = num(dp?.totalRides);
  const cp = raw.customerProfile ? obj(raw.customerProfile) : null;
  const customerRides = num(cp?.totalRides);
  return {
    id: str(raw.id),
    email: str(raw.email),
    phone: strOrNull(raw.phone),
    firstName: first,
    lastName: last,
    // Some accounts sign up with a phone only: fall back to e-mail, then phone.
    name: fullName(first, last, str(raw.email) || str(raw.phone)),
    role: oneOf(USER_ROLES, raw.role),
    accountStatus: oneOf(ACCOUNT_STATUSES, raw.status),
    driver: dp && {
      profileId: str(dp.id),
      licenceNumber: strOrNull(dp.licenseNumber),
      kycStatus: oneOf(KYC_STATUSES, dp.kycStatus),
      online: bool(dp.isAvailable),
      rating: rides > 0 && typeof dp.averageRating === "number" ? dp.averageRating : null,
      rides,
      vehicle: vehicle && {
        brand: str(vehicle.brand),
        model: str(vehicle.model),
        plate: str(vehicle.licensePlate),
        type: str(vehicle.vehicleType),
        vehicleClass: str(vehicle.vehicleClass),
        approvalStatus: str(vehicle.approvalStatus),
      },
    },
    customer: cp && {
      profileId: str(cp.id),
      rating: customerRides > 0 && typeof cp.averageRating === "number" ? cp.averageRating : null,
      rides: customerRides,
      homeAddress: strOrNull(cp.homeAddress),
    },
  };
}

// ── Vehicles: GET /vehicles (admin_plan.md R14) ────────────────────────────

/** Approval states seen in the API and its Postman flow (06 - Admin Panel > Vehicle review). */
export const VEHICLE_STATUSES = [
  "DRAFT",
  "PENDING_REVIEW",
  "APPROVED",
  "REJECTED",
  "SUSPENDED",
  "DEACTIVATED",
] as const;
export type VehicleStatus = (typeof VEHICLE_STATUSES)[number] | Unknown;

export type PlatformVehicle = {
  id: string;
  plate: string;
  brand: string;
  model: string;
  year: number | null;
  color: string;
  capacity: number | null;
  type: string;
  vehicleClass: string;
  status: VehicleStatus;
  adminNote: string | null;
  insuranceUntil: string | null;
  registrationUntil: string | null;
  /** Whether the document was sent; its link is not passed to the screens. */
  hasInsuranceDocument: boolean;
  hasRegistrationDocument: boolean;
  photoCount: number;
  driver: { profileId: string; userId: string; name: string; email: string } | null;
  operatorId: string | null;
  createdAt: string;
  updatedAt: string;
  reviewedAt: string | null;
};

export function vehicleOf(v: unknown): PlatformVehicle {
  const raw = obj(v);
  const dp = raw.driverProfile ? obj(raw.driverProfile) : null;
  const user = dp?.user ? obj(dp.user) : null;
  const year = num(raw.year, NaN);
  const capacity = num(raw.capacity, NaN);
  return {
    id: str(raw.id),
    plate: str(raw.licensePlate),
    brand: str(raw.brand),
    model: str(raw.model),
    year: Number.isFinite(year) ? year : null,
    color: str(raw.color),
    capacity: Number.isFinite(capacity) ? capacity : null,
    type: str(raw.vehicleType),
    vehicleClass: str(raw.vehicleClass),
    status: oneOf(VEHICLE_STATUSES, raw.approvalStatus),
    adminNote: strOrNull(raw.adminNote),
    insuranceUntil: strOrNull(raw.insuranceExpiryDate),
    registrationUntil: strOrNull(raw.registrationExpiryDate),
    hasInsuranceDocument: !!strOrNull(raw.insuranceDocumentUrl),
    hasRegistrationDocument: !!strOrNull(raw.registrationDocumentUrl),
    photoCount: list(raw.photoUrls).length,
    driver:
      dp && user
        ? {
            profileId: str(dp.id),
            userId: str(user.id),
            name: fullName(str(user.firstName), str(user.lastName), str(user.email)),
            email: str(user.email),
          }
        : null,
    operatorId: strOrNull(raw.tvdeOperatorId),
    createdAt: str(raw.createdAt),
    updatedAt: str(raw.updatedAt),
    reviewedAt: strOrNull(raw.reviewedAt),
  };
}
