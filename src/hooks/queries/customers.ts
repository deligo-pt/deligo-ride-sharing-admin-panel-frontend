"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { qk } from "@/lib/query-keys";
import type { CustomerListParams } from "@/types/customer";
import { listCustomers } from "@/services/customers";

export function useCustomers(params: CustomerListParams) {
  return useQuery({
    queryKey: qk.customers.list(params),
    queryFn: () => listCustomers(params),
    placeholderData: keepPreviousData,
  });
}
