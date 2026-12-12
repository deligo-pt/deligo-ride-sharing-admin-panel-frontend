import type { ActionResult } from "@/lib/api/action-result";
import type { Paged, PlatformUser, PlatformVehicle } from "@/lib/api/review-types";

export type {
  PlatformUser,
  PlatformDriver,
  DriverVehicle,
  PlatformVehicle,
} from "@/lib/api/review-types";

/**
 * People lists from the real API (admin_plan.md Part 2). One server action
 * per call, loaded lazily like services/registration-review.ts.
 */
const users = () => import("@/lib/api/actions/users");
const vehicles = () => import("@/lib/api/actions/vehicles");

async function run<T>(call: Promise<ActionResult<T>>): Promise<T> {
  const { unwrap } = await import("@/lib/api/action-result");
  return unwrap(await call);
}

export const listUsers = async (
  filter: { role?: "DRIVER" | "CUSTOMER"; status?: string; page?: number; limit?: number } = {},
): Promise<Paged<PlatformUser>> => run((await users()).listUsersAction(filter));

/**
 * Every account of a role, all pages (100 each). The API has no search, so
 * lists search and filter what this returns (45 drivers, 19 customers today).
 */
export async function listAllUsers(role?: "DRIVER" | "CUSTOMER"): Promise<PlatformUser[]> {
  const all: PlatformUser[] = [];
  for (let page = 1, pages = 1; page <= pages && page <= 50; page++) {
    const result = await listUsers({ role, page, limit: 100 });
    pages = result.totalPages;
    all.push(...result.items);
  }
  return all;
}

/** Every vehicle (`GET /vehicles` sends them all, no paging). */
export const listVehicles = async (): Promise<PlatformVehicle[]> =>
  run((await vehicles()).listVehiclesAction());
