"use client";

import { useQuery } from "@tanstack/react-query";
import { operatorQueueKey } from "@/features/reviews/operator-review-card";
import { listOperatorApplicants, type OperatorApplicant } from "@/services/registration-review";
import { listAllUsers, type PlatformUser } from "@/services/people";

export const FLEET_ROLES = ["TVDE_OPERATOR", "FLEET_MANAGER"] as const;
export const fleetKey = ["people", "fleet"] as const;
export const fleetHref = (id: string) => `/fleet-managers/${encodeURIComponent(id)}` as const;

/**
 * Fleet accounts (admin_plan.md R13): `GET /users` without a role (the API's
 * `role` takes only DRIVER / CUSTOMER), kept to TVDE operators and fleet
 * managers. They come with e-mail and status only — no company.
 */
export function useFleetAccounts() {
  return useQuery({
    queryKey: fleetKey,
    queryFn: async (): Promise<PlatformUser[]> =>
      (await listAllUsers()).filter((u) => (FLEET_ROLES as readonly string[]).includes(u.role)),
  });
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
