import type { ActionResult } from "@/lib/api/action-result";
import type { RegistrationFilter } from "@/lib/api/actions/driver-registrations";
import type { ReconcileInput } from "@/lib/api/actions/driver-documents";
import type {
  BlockResult,
  DocumentRecord,
  FileLink,
  KycDecisionResult,
  LicenceExpiryResult,
  OperatorApplicant,
  Outcome,
  Paged,
  RegistrationDetail,
  RegistrationSummary,
} from "@/lib/api/review-types";

export type { RegistrationFilter } from "@/lib/api/actions/driver-registrations";
export type { ReconcileInput } from "@/lib/api/actions/driver-documents";
export * from "@/lib/api/review-types";

/**
 * Fleet manager and driver approval for the screens (admin_plan.md R0, real
 * API only). Each function calls one server action and turns its error back
 * into a `ServiceError`. Actions load lazily, like services/reviews.ts.
 */

const operators = () => import("@/lib/api/actions/operator-review");
const registrations = () => import("@/lib/api/actions/driver-registrations");
const documents = () => import("@/lib/api/actions/driver-documents");
const kyc = () => import("@/lib/api/actions/kyc");

async function run<T>(call: Promise<ActionResult<T>>): Promise<T> {
  const { unwrap } = await import("@/lib/api/action-result");
  return unwrap(await call);
}

// ── Fleet managers (TVDE operators) ───────────────────────────────────────

export const listOperatorApplicants = async (
  page?: number,
  limit?: number,
): Promise<Paged<OperatorApplicant>> =>
  run((await operators()).listOperatorApplicantsAction(page, limit));

export const acceptOperator = async (userId: string): Promise<null> =>
  run((await operators()).acceptOperatorAction(userId));

export const rejectOperator = async (v: { userId: string; reason: string }): Promise<null> =>
  run((await operators()).rejectOperatorAction(v.userId, v.reason));

export const setOperatorLicenceExpiry = async (v: {
  userId: string;
  day: string;
}): Promise<LicenceExpiryResult> =>
  run((await operators()).setOperatorLicenceExpiryAction(v.userId, v.day));

// ── Driver registrations ──────────────────────────────────────────────────

export const listRegistrations = async (
  filter: RegistrationFilter = {},
): Promise<Paged<RegistrationSummary>> =>
  run((await registrations()).listRegistrationsAction(filter));

export const getRegistration = async (id: string): Promise<RegistrationDetail> =>
  run((await registrations()).getRegistrationAction(id));

export const completeRegistration = async (
  id: string,
): Promise<{ outcome: Outcome; detail: RegistrationDetail }> =>
  run((await registrations()).completeRegistrationAction(id));

// ── Driver documents ──────────────────────────────────────────────────────

export const listDriverDocuments = async (
  driverProfileId: string,
  options: { type?: string; reconciliationRequired?: boolean; page?: number; limit?: number } = {},
): Promise<Paged<DocumentRecord>> =>
  run((await documents()).listDriverDocumentsAction(driverProfileId, options));

export const listPendingDocuments = async (
  page?: number,
  limit?: number,
): Promise<Paged<DocumentRecord>> =>
  run((await documents()).listPendingDocumentsAction(page, limit));

/** Ask only when the file is opened; don't cache or log the URL. */
export const getFileLink = async (fileId: string): Promise<FileLink> =>
  run((await documents()).fileLinkAction(fileId));

export const reviewDocument = async (v: {
  recordId: string;
  decision: "APPROVED" | "REJECTED";
  reason?: string;
}): Promise<{ outcome: Outcome; record: DocumentRecord }> =>
  run((await documents()).reviewDocumentAction(v.recordId, v.decision, v.reason));

export const reconcileDocument = async (v: {
  recordId: string;
  input: ReconcileInput;
}): Promise<{ outcome: Outcome; record: DocumentRecord }> =>
  run((await documents()).reconcileDocumentAction(v.recordId, v.input));

// ── KYC and blocking ──────────────────────────────────────────────────────

export const reviewDriverKyc = async (v: {
  driverProfileId: string;
  decision: "APPROVED" | "REJECTED";
  reason?: string;
  note?: string;
}): Promise<KycDecisionResult> =>
  run(
    (await kyc()).reviewDriverKycAction(v.driverProfileId, v.decision, {
      reason: v.reason,
      note: v.note,
    }),
  );

export const blockUser = async (userId: string): Promise<BlockResult> =>
  run((await kyc()).blockUserAction(userId));

export const unblockUser = async (userId: string): Promise<BlockResult> =>
  run((await kyc()).unblockUserAction(userId));
