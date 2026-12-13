import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { listAllUsers, listVehicles, type PlatformUser } from "@/services/people";

/**
 * The live people lists' queries, in one small file so the menu can preload a
 * list's data when its link is hovered (design_plan.md X4) without loading the
 * list pages themselves. Lists and detail pages use the same options, so they
 * share one cache entry.
 */
export const FLEET_ROLES = ["TVDE_OPERATOR", "FLEET_MANAGER"] as const;

export const customersKey = ["people", "customers"] as const;
export const driversKey = ["people", "drivers"] as const;
export const fleetKey = ["people", "fleet"] as const;
export const vehiclesKey = ["people", "vehicles"] as const;

export const customersQuery = queryOptions({
  queryKey: customersKey,
  queryFn: () => listAllUsers("CUSTOMER"),
});

export const driversQuery = queryOptions({
  queryKey: driversKey,
  queryFn: () => listAllUsers("DRIVER"),
});

/**
 * Fleet accounts (admin_plan.md R13): `GET /users` without a role (the API's
 * `role` takes only DRIVER / CUSTOMER), kept to TVDE operators and fleet
 * managers.
 */
export const fleetQuery = queryOptions({
  queryKey: fleetKey,
  queryFn: async (): Promise<PlatformUser[]> =>
    (await listAllUsers()).filter((u) => (FLEET_ROLES as readonly string[]).includes(u.role)),
});

export const vehiclesQuery = queryOptions({ queryKey: vehiclesKey, queryFn: listVehicles });

/** What hovering a menu link preloads, by the link's permission module. */
export const PRELOAD: Partial<Record<string, (client: QueryClient) => Promise<void>>> = {
  customers: (client) => client.prefetchQuery(customersQuery),
  drivers: (client) => client.prefetchQuery(driversQuery),
  fleet: (client) => client.prefetchQuery(fleetQuery),
  vehicles: (client) => client.prefetchQuery(vehiclesQuery),
};
