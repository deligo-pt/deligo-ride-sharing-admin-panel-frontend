export const eligibilityKey = ["driver-eligibility"] as const;

/** One driver's eligibility page. */
export const eligibilityHref = (driverProfileId: string) =>
  `/drivers/eligibility/${encodeURIComponent(driverProfileId)}` as const;

/** The list, optionally one fleet's drivers (`operatorId` = the TVDE operator's id). */
export const eligibilityListHref = (operatorId?: string) =>
  `/drivers/eligibility${operatorId ? `?operatorId=${encodeURIComponent(operatorId)}` : ""}` as const;
