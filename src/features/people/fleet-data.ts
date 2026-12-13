"use client";

import { useQuery } from "@tanstack/react-query";
import { operatorQueueKey } from "@/features/reviews/operator-review-card";
import { listOperatorApplicants, type OperatorApplicant } from "@/services/registration-review";

import { fleetQuery } from "./queries";
export { FLEET_ROLES, fleetKey } from "./queries";
export const fleetHref = (id: string) => `/fleet-managers/${encodeURIComponent(id)}` as const;

/** Fleet accounts (`queries.ts`); they come with e-mail and status only — no company. */
export function useFleetAccounts() {
  return useQuery(fleetQuery);
}

/**
 * Company details exist only while an operator waits in the approval queue
 * (`/kyc/pending?role=TVDE_OPERATOR`), by user id. Under the queue's key, so
 * an approval or rejection refreshes it.
 */
export function useWaitingOperators() {
  return useQuery({
    queryKey: [...operatorQueueKey, "all"],
    queryFn: async () => {
      const byUser = new Map<string, OperatorApplicant>();
      for (let page = 1, pages = 1; page <= pages && page <= 50; page++) {
        const result = await listOperatorApplicants(page, 100);
        pages = result.totalPages;
        for (const o of result.items) byUser.set(o.userId, o);
      }
      return byUser;
    },
    staleTime: 60_000,
  });
}
