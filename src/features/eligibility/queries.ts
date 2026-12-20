export const eligibilityKey = ["driver-eligibility"] as const;

/** One driver's eligibility page. */
export const eligibilityHref = (driverProfileId: string) =>
  `/drivers/eligibility/${encodeURIComponent(driverProfileId)}` as const;
