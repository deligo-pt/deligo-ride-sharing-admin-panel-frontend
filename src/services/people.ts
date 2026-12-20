import type { ActionResult } from "@/lib/api/action-result";
import type {
  Paged,
  PlatformUser,
  PlatformVehicle,
  StatusChange,
  StatusChangeResult,
  UserRole,
  VehicleFilter,
} from "@/lib/api/review-types";
import type {
  DocumentDecision,
  VehicleDecision,
  VehicleStatusAction,
} from "@/lib/api/vehicle-review";
import type { VehicleDetail } from "@/lib/api/vehicle-types";
import { withStepUp } from "@/stores/step-up";

export type {
  PlatformUser,
  PlatformDriver,
  DriverVehicle,
  PlatformVehicle,
  StatusChange,
  StatusChangeResult,
  StatusErrorKind,
} from "@/lib/api/review-types";
export {
  STATUS_CHANGES,
  STATUS_REASON_MAX,
  hasBlockFor,
  statusChangesFor,
  statusErrorKind,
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

/** One page of vehicles; search and filters run at the API. */
export const listVehicles = async (filter: VehicleFilter): Promise<Paged<PlatformVehicle>> =>
  run((await vehicles()).listVehiclesAction(filter));

export const getVehicle = async (id: string): Promise<VehicleDetail> =>
  run((await vehicles()).getVehicleAction(id));

/** Short-lived: ask only when the file is opened, never keep it. Asks for a code when the API wants one. */
export const getVehicleFileLink = (v: { id: string; documentId: string; reason: string }) =>
  withStepUp(async () =>
    run((await vehicles()).vehicleFileLinkAction(v.id, v.documentId, v.reason)),
  );

/**
 * A fleet's operator id by its user id, from the vehicles (at most 500):
 * account lists don't carry it. `null` = no vehicle; `undefined` = not among
 * the first 500.
 */
export async function vehicleFleetOfUser(userId: string): Promise<string | null | undefined> {
  for (let page = 1; page <= 5; page++) {
    const { items, totalPages } = await listVehicles({ page, limit: 100 });
    const id = items.find((v) => v.fleet?.userId === userId)?.fleet?.id;
    if (id) return id;
    if (page >= totalPages) return null;
  }
  return undefined;
}

/**
 * Suspend / reactivate / deactivate one account (plan PA0); asks for a code
 * when the API wants step-up. Throws a
 * `ServiceError`; `statusErrorKind(error)` tells the screen what to say.
 */
export const changeUserStatus = async (v: {
  userId: string;
  role: UserRole;
  status: StatusChange;
  reason?: string;
}): Promise<StatusChangeResult> =>
  withStepUp(async () =>
    run(
      (await users()).changeUserStatusAction(v.userId, v.status, {
        role: v.role,
        reason: v.reason,
      }),
    ),
  );

export const reviewVehicleDocument = async (v: {
  id: string;
  documentId: string;
  decision: DocumentDecision;
  reason?: string;
}) => run((await vehicles()).reviewVehicleDocumentAction(v.id, v.documentId, v.decision, v.reason));

/** One after the other; stops at the first that fails. */
export async function startVehicleReview(v: { id: string; documentIds: string[] }) {
  for (const documentId of v.documentIds)
    await reviewVehicleDocument({ id: v.id, documentId, decision: "UNDER_REVIEW" });
}

export const reviewVehicle = async (v: {
  id: string;
  decision: VehicleDecision;
  reason?: string;
}) => run((await vehicles()).reviewVehicleAction(v.id, v.decision, v.reason));

/** `text` = the reason, or an optional note when bringing a vehicle back. */
export const changeVehicleStatus = async (v: {
  id: string;
  action: VehicleStatusAction;
  text?: string;
}) => run((await vehicles()).vehicleStatusAction(v.id, v.action, v.text));
