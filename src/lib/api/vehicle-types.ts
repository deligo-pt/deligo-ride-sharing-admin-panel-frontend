import { vehicleOf, type PlatformVehicle } from "./review-types";

/**
 * One vehicle as an admin sees it, `GET /vehicles/:id` (module 6 plan VA2).
 * Measured on the live server, 20 Dec 2026. `fileUrl` and the `...DocumentUrl`
 * fields hold private storage keys, so they are never passed to the screens.
 */
export const VEHICLE_DOCUMENTS = [
  "VEHICLE_REGISTRATION_CERTIFICATE",
  "INSURANCE_CERTIFICATE",
  "PERIODIC_INSPECTION_CERTIFICATE",
  "TVDE_REGISTRATION_EVIDENCE",
] as const;
export const DOCUMENT_CATEGORIES = [...VEHICLE_DOCUMENTS, "OTHER"] as const;

export type VehicleDocument = {
  id: string;
  category: string;
  /** The fleet's own name for an OTHER document. */
  label: string;
  number: string;
  issuedAt: string | null;
  expiresAt: string | null;
  version: number;
  current: boolean;
  status: string;
  expired: boolean;
  submittedAt: string | null;
  reason: string;
};

export type VehicleEvent = {
  id: string;
  action: string;
  toDocumentStatus: string;
  document: { category: string; label: string } | null;
  reason: string;
  by: string;
  /** Who acted: DeliGo, the fleet, or the server by itself. */
  side: "deligo" | "fleet" | "system";
  at: string | null;
};

export type VehicleDetail = PlatformVehicle & {
  vin: string;
  registration: { number: string; authority: string; date: string | null };
  insurance: { provider: string; policy: string; start: string | null };
  inspection: { type: string; date: string | null };
  imt: { number: string; date: string | null };
  tvde: { number: string; date: string | null };
  photos: string[];
  reasons: { rejected: string; suspended: string; deactivated: string };
  submittedAt: string | null;
  approvedAt: string | null;
  createdBy: string;
  reviewedBy: string;
  /** Every version, as sent. */
  documents: VehicleDocument[];
  history: VehicleEvent[];
};

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {};
const list = (v: unknown) => (Array.isArray(v) ? v : []);
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const date = (v: unknown) => (Number.isFinite(Date.parse(str(v))) ? str(v) : null);
const link = (v: unknown) => (/^https?:\/\//.test(str(v)) ? str(v) : "");
const person = (v: unknown) => {
  const p = obj(v);
  return [str(p.firstName), str(p.lastName)].filter(Boolean).join(" ") || str(p.email);
};

function documentOf(v: unknown): VehicleDocument {
  const d = obj(v);
  return {
    id: str(d.id),
    category: str(d.category),
    label: str(d.label),
    number: str(d.documentNumber),
    issuedAt: date(d.issuedAt),
    expiresAt: date(d.expiresAt),
    version: typeof d.version === "number" ? d.version : 1,
    current: d.isCurrent === true,
    status: str(d.status),
    expired: d.isExpired === true || d.status === "EXPIRED",
    submittedAt: date(d.submittedAt),
    reason: str(d.rejectionReason),
  };
}

export function vehicleDetailOf(data: unknown): VehicleDetail {
  const v = obj(data);
  const documents = list(v.documents).map(documentOf);
  return {
    ...vehicleOf(v),
    vin: str(v.vin),
    registration: {
      number: str(v.registrationNumber),
      authority: str(v.registrationAuthority),
      date: date(v.registrationDate),
    },
    insurance: {
      provider: str(v.insuranceProvider),
      policy: str(v.insurancePolicyNumber),
      start: date(v.insuranceStartDate),
    },
    inspection: { type: str(v.inspectionType), date: date(v.inspectionDate) },
    imt: { number: str(v.imtRegistrationNumber), date: date(v.imtRegistrationDate) },
    tvde: { number: str(v.tvdeRegistrationNumber), date: date(v.tvdeRegistrationDate) },
    photos: list(v.photoUrls).map(link).filter(Boolean),
    reasons: {
      rejected: str(v.rejectionReason),
      suspended: str(v.suspensionReason),
      deactivated: str(v.deactivationReason),
    },
    submittedAt: date(v.submittedAt),
    approvedAt: date(v.approvedAt),
    createdBy: person(v.createdBy),
    reviewedBy: person(v.reviewedBy),
    documents,
    history: list(v.history).map((h) => {
      const e = obj(h);
      const role = str(e.actorRole);
      const about = documents.find((d) => d.id && d.id === str(e.documentId));
      const category = about?.category || str(obj(e.metadata).category);
      return {
        id: str(e.id),
        action: str(e.action),
        toDocumentStatus: str(e.toDocumentStatus),
        document: category ? { category, label: about?.label ?? "" } : null,
        reason: str(e.reason),
        by: person(e.actor),
        side: /ADMIN$/.test(role) ? "deligo" : person(e.actor) ? "fleet" : "system",
        at: date(e.createdAt),
      };
    }),
  };
}

/** The four mandatory documents (null = missing), then the others; and the old versions. */
export function vehicleDocumentGroups(documents: VehicleDocument[]) {
  const current = documents.filter((d) => d.current);
  const mandatory = (VEHICLE_DOCUMENTS as readonly string[]).slice();
  return {
    mandatory: VEHICLE_DOCUMENTS.map((category) => ({
      category,
      document: current.find((d) => d.category === category) ?? null,
    })),
    others: current.filter((d) => !mandatory.includes(d.category)),
    earlier: documents
      .filter((d) => !d.current)
      .sort((a, b) => (b.submittedAt ?? "").localeCompare(a.submittedAt ?? "")),
  };
}

/** The public address of an older file, kept before files became private (409 LEGACY_FILE). */
export const legacyVehicleFile = (data: unknown, documentId: string) =>
  link(
    list(obj(data).documents)
      .map(obj)
      .find((d) => str(d.id) === documentId)?.fileUrl,
  );
