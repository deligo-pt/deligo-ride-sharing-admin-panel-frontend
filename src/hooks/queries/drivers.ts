"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { qk } from "@/lib/query-keys";
import type { DriverListParams } from "@/types/driver";
import { listDrivers } from "@/services/drivers";

export function useDrivers(params: DriverListParams) {
  return useQuery({
    queryKey: qk.drivers.list(params),
    queryFn: () => listDrivers(params),
    placeholderData: keepPreviousData,
  });
}
