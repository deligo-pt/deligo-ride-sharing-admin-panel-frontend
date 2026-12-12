"use client";

import { useQuery } from "@tanstack/react-query";
import type { NavKey } from "@/config/nav";
import { isApiAuth } from "@/lib/api/config";
import {
  listOperatorApplicants,
  listPendingDocuments,
  listRegistrations,
} from "@/services/registration-review";
import { pendingDocumentsKey } from "./pending-documents-card";
import { operatorQueueKey } from "./operator-review-card";
import { registrationQueueKey } from "./registration-queue-card";

const REFRESH = 60_000;
/** A count is one row asked for and `meta.total` read. */
const one = { refetchInterval: REFRESH, staleTime: 30_000, retry: false } as const;

/**
 * What waits for review, per sidebar item (admin_plan.md R6). Real sign-in
 * only; a failed count shows nothing rather than an error. The keys sit under
 * each queue's own key, so a decision that refreshes a queue refreshes its
 * count too.
 */
export function useNavCounts(): Partial<Record<NavKey, number>> {
  const enabled = isApiAuth();
  const operators = useQuery({
    queryKey: [...operatorQueueKey, "count"],
    queryFn: () => listOperatorApplicants(1, 1),
    enabled,
    ...one,
  });
  const registrations = useQuery({
    queryKey: [...registrationQueueKey, "waiting"],
    queryFn: () => listRegistrations({ status: "SUBMITTED", page: 1, limit: 1 }),
    enabled,
    ...one,
  });
  const documents = useQuery({
    queryKey: [...pendingDocumentsKey, "count"],
    queryFn: () => listPendingDocuments(1, 1),
    enabled,
    ...one,
  });
  return {
    // On the request pages, not the lists (admin_plan.md R9, D8).
    fleetRequests: operators.data?.total,
    driverRequests: registrations.data?.total,
    documents: documents.data?.total,
  };
}
