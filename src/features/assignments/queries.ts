import type { AssignmentFilter } from "@/services/assignments";

export const assignmentsKey = ["assignments"] as const;

export const assignmentHref = (id: string) =>
  `/vehicles/assignments/${encodeURIComponent(id)}` as const;

/** The list, showing one fleet's, one driver's or one vehicle's assignments. */
export const assignmentsHref = (
  only: Pick<AssignmentFilter, "operatorId" | "driverProfileId" | "vehicleId"> = {},
) => {
  const q = new URLSearchParams(only as Record<string, string>).toString();
  return `/vehicles/assignments${q ? `?${q}` : ""}` as const;
};
