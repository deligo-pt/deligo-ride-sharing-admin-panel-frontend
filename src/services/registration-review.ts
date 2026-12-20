import type { ActionResult } from "@/lib/api/action-result";
import type { RegistrationFilter } from "@/lib/api/actions/driver-registrations";
import type { ReconcileInput } from "@/lib/api/actions/driver-documents";
import type {
  BlockResult,
  DocumentRecord,
  FileLink,
  KycDecisionResult,
  LicenceRenewal,
  LicenceExpiryResult,
  OperatorApplicant,
  Outcome,
  Paged,
  RegistrationDetail,
  RegistrationSummary,
} from "@/lib/api/review-types";
import { withStepUp } from "@/stores/step-up";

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
  withStepUp(async () => run((await operators()).acceptOperatorAction(userId)));

export const rejectOperator = async (v: { userId: string; reason: string }): Promise<null> =>
  withStepUp(async () => run((await operators()).rejectOperatorAction(v.userId, v.reason)));

export const setOperatorLicenceExpiry = async (v: {
  userId: string;
  day: string;
}): Promise<LicenceExpiryResult> =>
  withStepUp(async () => run((await operators()).setOperatorLicenceExpiryAction(v.userId, v.day)));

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
  withStepUp(async () => run((await registrations()).completeRegistrationAction(id)));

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

/**
 * Ask only when the file is opened; don't cache or log the URL. Asks for a
 * code when the API wants step-up.
 */
export const getFileLink = (fileId: string): Promise<FileLink> =>
  withStepUp(() => getFilePreviewLink(fileId));

/** For pictures that load by themselves: no code question, the file stays locked. */
export const getFilePreviewLink = async (fileId: string): Promise<FileLink> =>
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
  withStepUp(async () =>
    run(
      (await kyc()).reviewDriverKycAction(v.driverProfileId, v.decision, {
        reason: v.reason,
        note: v.note,
      }),
    ),
  );

export const blockUser = async (userId: string, reason: string): Promise<BlockResult> =>
  withStepUp(async () => run((await kyc()).blockUserAction(userId, reason)));

export const unblockUser = async (userId: string, reason: string): Promise<BlockResult> =>
  withStepUp(async () => run((await kyc()).unblockUserAction(userId, reason)));

// ── IMT licence renewals (plan PA4) ─────────────────────────────────────────

const renewals = () => import("@/lib/api/actions/licence-renewals");

export const listLicenceRenewals = async (
  filter: { status?: string; page?: number; limit?: number } = {},
): Promise<Paged<LicenceRenewal>> => run((await renewals()).listLicenceRenewalsAction(filter));

export const reviewLicenceRenewal = async (v: {
  id: string;
  decision: "APPROVED" | "REJECTED";
  reason?: string;
}): Promise<LicenceRenewal> =>
  withStepUp(async () =>
    run((await renewals()).reviewLicenceRenewalAction(v.id, v.decision, v.reason)),
  );
