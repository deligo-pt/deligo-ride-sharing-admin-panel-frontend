"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { qk } from "@/lib/query-keys";
import type { FleetListParams } from "@/types/fleet";
import { listFleetManagers } from "@/services/fleet";

/** `enabled` lets a screen skip the request when the role may not open Fleet managers (P7). */
export function useFleetManagers(params: FleetListParams, enabled = true) {
  return useQuery({
    queryKey: qk.fleet.list(params),
    queryFn: () => listFleetManagers(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}
