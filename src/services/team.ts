import { unwrap } from "@/lib/api/action-result";
import type { MemberDecision, TeamFilter } from "@/lib/api/team-types";
import { withStepUp } from "@/stores/step-up";

export * from "@/lib/api/team-types";

/** Fleets' team members, real API only (module 5 plan OA3). */
const actions = () => import("@/lib/api/actions/team");

export const listTeam = async (filter: TeamFilter) =>
  unwrap(await (await actions()).listTeamAction(filter));

/** Asks for the 6-digit code when the API wants one. */
export const decideMember = (id: string, decision: MemberDecision, reason: string) =>
  withStepUp(async () => unwrap(await (await actions()).decideMemberAction(id, decision, reason)));
