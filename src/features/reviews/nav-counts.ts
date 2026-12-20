"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { NavKey } from "@/config/nav";
import { vehiclesKey } from "@/features/people/queries";
import { isApiAuth } from "@/lib/api/config";
import { listVehicles } from "@/services/people";
import {
  listLicenceRenewals,
  listOperatorApplicants,
  listPendingDocuments,
  listRegistrations,
} from "@/services/registration-review";
import { licenceRenewalsKey } from "./licence-renewals";
import { pendingDocumentsKey } from "./pending-documents-card";
import { operatorQueueKey } from "./operator-review-card";
import { registrationQueueKey } from "./registration-queue-card";

const REFRESH = 60_000;
/** A count is one row asked for and `meta.total` read. */
const one = { refetchInterval: REFRESH, staleTime: 30_000, retry: false } as const;

/**
 * Server actions run one at a time, so on a fresh load the counts would hold up
 * the page's own data. They start a moment later.
 */
function usePageFirst() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 500);
    return () => clearTimeout(timer);
  }, []);
  return ready;
}

/**
 * What waits for review, per sidebar item (admin_plan.md R6). Real sign-in
 * only; a failed count shows nothing rather than an error. The keys sit under
 * each queue's own key, so a decision that refreshes a queue refreshes its
 * count too.
 */
export function useNavCounts(): Partial<Record<NavKey, number>> {
  const enabled = usePageFirst() && isApiAuth();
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
  const renewals = useQuery({
    queryKey: [...licenceRenewalsKey, "count"],
    queryFn: () => listLicenceRenewals({ status: "PENDING", page: 1, limit: 1 }),
    enabled,
    ...one,
  });
  const vehicles = useQuery({
    queryKey: [...vehiclesKey, "count"],
    queryFn: () => listVehicles({ status: "PENDING_REVIEW", page: 1, limit: 1 }),
    enabled,
    ...one,
  });
  return {
    vehiclesPending: vehicles.data?.total,
    fleetLicences: renewals.data?.total,
    // On the request pages, not the lists (admin_plan.md R9, D8).
    fleetRequests: operators.data?.total,
    driverRequests: registrations.data?.total,
    documents: documents.data?.total,
  };
}
