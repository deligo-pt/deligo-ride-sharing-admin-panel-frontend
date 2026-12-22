import { unwrap } from "@/lib/api/action-result";
import type { AssignmentFilter } from "@/lib/api/assignment-types";

export * from "@/lib/api/assignment-types";
export { uuidOr } from "@/lib/api/association-types";

/** Driver–vehicle assignments, real API only and read only (module 7 plan AA1). */
const actions = () => import("@/lib/api/actions/assignments");

export const listAssignments = async (filter: AssignmentFilter) =>
  unwrap(await (await actions()).listAssignmentsAction(filter));

export const getAssignment = async (id: string) =>
  unwrap(await (await actions()).getAssignmentAction(id));
