import type { AssociationFilter } from "@/services/associations";

export const associationsKey = ["associations"] as const;

export const associationHref = (id: string) =>
  `/drivers/associations/${encodeURIComponent(id)}` as const;

/** The list, showing one fleet's or one driver's links. */
export const associationsHref = (only: Pick<AssociationFilter, "operatorId" | "driverProfileId">) =>
  `/drivers/associations?${new URLSearchParams(only as Record<string, string>)}` as const;
