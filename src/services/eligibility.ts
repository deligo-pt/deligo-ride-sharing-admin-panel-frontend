import { unwrap } from "@/lib/api/action-result";
import type {
  ComplianceInput,
  EligibilityFilter,
  OverrideInput,
} from "@/lib/api/eligibility-types";

export * from "@/lib/api/eligibility-types";

/** Driver eligibility, real API only (module 4 plan MA3 to MA6). */
const actions = () => import("@/lib/api/actions/eligibility");

export const listDriverEligibility = async (filter: EligibilityFilter) =>
  unwrap(await (await actions()).listDriverEligibilityAction(filter));

export const getDriverEligibility = async (driverProfileId: string) =>
  unwrap(await (await actions()).getDriverEligibilityAction(driverProfileId));

export const listEligibilityHistory = async (
  driverProfileId: string,
  page: number,
  trigger?: string,
) =>
  unwrap(await (await actions()).listEligibilityHistoryAction(driverProfileId, { page, trigger }));

export const listEligibilityAudit = async (
  driverProfileId: string,
  page: number,
  action?: string,
  limit?: number,
) =>
  unwrap(
    await (await actions()).listEligibilityAuditAction(driverProfileId, { page, action, limit }),
  );

export const recheckEligibility = async (driverProfileId: string, note?: string) =>
  unwrap(await (await actions()).recheckEligibilityAction(driverProfileId, note));

export const recordCompliance = async (driverProfileId: string, input: ComplianceInput) =>
  unwrap(await (await actions()).recordComplianceAction(driverProfileId, input));

export const createOverride = async (driverProfileId: string, input: OverrideInput) =>
  unwrap(await (await actions()).createOverrideAction(driverProfileId, input));

export const revokeOverride = async (driverProfileId: string, overrideId: string, reason: string) =>
  unwrap(await (await actions()).revokeOverrideAction(driverProfileId, overrideId, reason));
