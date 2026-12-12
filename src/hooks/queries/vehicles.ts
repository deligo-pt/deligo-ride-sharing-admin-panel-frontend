"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { qk } from "@/lib/query-keys";
import type { VehicleListParams } from "@/types/vehicle";
import { listVehicles } from "@/services/vehicles";

export function useVehicles(params: VehicleListParams) {
  return useQuery({
    queryKey: qk.vehicles.list(params),
    queryFn: () => listVehicles(params),
    placeholderData: keepPreviousData,
  });
}
