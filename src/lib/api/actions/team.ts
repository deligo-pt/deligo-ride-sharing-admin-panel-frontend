"use server";

import { ServiceError } from "@/lib/service-error";
import { actionError, type ActionResult } from "../action-result";
import { adminFetchPage, pageOf, queryOf } from "../admin-request";
import { uuidOr } from "../association-types";
import { REASON_MAX, reasonProblem } from "../review-types";
import { adminFetchStepUp } from "../step-up-request";
import {
  isMemberStatus,
  teamMemberOf,
  type MemberDecision,
  type TeamFilter,
  type TeamPage,
} from "../team-types";

/**
 * Fleets' team members, guide "Fleet Manager Panel: RBAC and Associations" §8
 * (Admin). None of these calls is in the Postman collection (20 Dec 2026).
 * `GET /admin/fleet-managers?status=&operatorId=&page=&limit=`: a plain array
 * with `meta`. `search` isn't documented, so it isn't offered.
 */
export async function listTeamAction(filter: TeamFilter = {}): Promise<ActionResult<TeamPage>> {
  try {
    const q = queryOf({
      status: isMemberStatus(filter.status) ? filter.status : undefined,
      operatorId: uuidOr(filter.operatorId),
      ...pageOf(filter.page, filter.limit, 20),
    });
    return {
      ok: true,
      data: await adminFetchPage(`/admin/fleet-managers${q}`, "members", teamMemberOf),
    };
  } catch (error) {
    return actionError(error);
  }
}

/**
 * `PATCH /admin/fleet-managers/:memberId/suspend { reason }` and `/reactivate
 * { reason? }`. The guide asks no step-up here; sent through it anyway, since
 * the API has asked before without the guide saying so.
 */
export async function decideMemberAction(
  id: string,
  decision: MemberDecision,
  reason = "",
): Promise<ActionResult<null>> {
  try {
    const member = uuidOr(id);
    if (!member) throw new ServiceError("NOT_FOUND", "Not found");
    if (decision !== "suspend" && decision !== "reactivate")
      throw new ServiceError("VALIDATION", "Unknown decision", "decision");
    const text = String(reason ?? "").trim();
    const problem =
      decision === "suspend" ? reasonProblem(text) : text.length > REASON_MAX ? "tooLong" : null;
    if (problem) throw new ServiceError("VALIDATION", problem, "reason");
    await adminFetchStepUp(
      `/admin/fleet-managers/${member}/${decision}`,
      "ACCOUNT_SECURITY_CHANGE",
      { method: "PATCH", body: text ? { reason: text } : {} },
    );
    return { ok: true, data: null };
  } catch (error) {
    return actionError(error);
  }
}
