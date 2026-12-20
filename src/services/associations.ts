import { unwrap } from "@/lib/api/action-result";
import type { AssociationDecision, AssociationFilter } from "@/lib/api/association-types";
import { withStepUp } from "@/stores/step-up";

export * from "@/lib/api/association-types";

/** Driver–fleet associations, real API only (module 5 plan OA1, OA2). */
const actions = () => import("@/lib/api/actions/associations");

export const listAssociations = async (filter: AssociationFilter) =>
  unwrap(await (await actions()).listAssociationsAction(filter));

export const getAssociation = async (id: string) =>
  unwrap(await (await actions()).getAssociationAction(id));

/** Asks for the 6-digit code when the API wants one. */
export const decideAssociation = (id: string, decision: AssociationDecision, reason: string) =>
  withStepUp(async () =>
    unwrap(await (await actions()).decideAssociationAction(id, decision, reason)),
  );

/**
 * A fleet's operator id by its user id: account lists don't carry it. Looks
 * through the associations (newest first, at most 500). `null` = this fleet
 * has none; `undefined` = not among the first 500.
 */
export async function operatorIdOfUser(userId: string): Promise<string | null | undefined> {
  for (let page = 1; page <= 5; page++) {
    const { items, totalPages } = await listAssociations({ page, limit: 100 });
    const id = items.find((a) => a.fleet.userId === userId)?.fleet.id;
    if (id) return id;
    if (page >= totalPages) return null;
  }
  return undefined;
}
