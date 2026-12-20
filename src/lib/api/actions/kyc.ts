"use server";

import { ServiceError } from "@/lib/service-error";
import { actionError, type ActionResult } from "../action-result";
import { seg } from "../admin-request";
import { adminFetchStepUp } from "../step-up-request";
import {
  NOTE_MAX,
  blockResultOf,
  kycDecisionOf,
  reasonProblem,
  type BlockResult,
  type KycDecisionResult,
} from "../review-types";

/**
 * Driver KYC decision and block / unblock, guide §5 and §8. Postman
 * "06 - Admin Panel > KYC and onboarding review > Approve the Driver's KYC
 * (last step of registration review)".
 */

/**
 * PATCH /kyc/profiles/:driverProfileId/review. Approve: account ACTIVE.
 * Reject (reason 5–500): back to PENDING_VERIFICATION and the driver's
 * sessions end. Approving needs every private document verified (409 otherwise).
 */
export async function reviewDriverKycAction(
  driverProfileId: string,
  decision: "APPROVED" | "REJECTED",
  options: { reason?: string; note?: string } = {},
): Promise<ActionResult<KycDecisionResult>> {
  try {
    if (decision !== "APPROVED" && decision !== "REJECTED")
      throw new ServiceError("VALIDATION", "Unknown decision", "decision");
    const body: Record<string, string> = { kycStatus: decision };
    if (decision === "REJECTED") {
      if (reasonProblem(options.reason ?? ""))
        throw new ServiceError("VALIDATION", "Reason must be 5–500 characters", "reason");
      body.rejectionReason = options.reason!.trim();
    }
    const note = options.note?.trim();
    if (note) {
      if (note.length > NOTE_MAX) throw new ServiceError("VALIDATION", "Note too long", "note");
      body.reviewNote = note;
    }
    const data = await adminFetchStepUp(
      `/kyc/profiles/${seg(driverProfileId)}/review`,
      "ACCOUNT_SECURITY_CHANGE",
      {
        method: "PATCH",
        body,
      },
    );
    return { ok: true, data: kycDecisionOf(data) };
  } catch (error) {
    return actionError(error);
  }
}

/**
 * PATCH /kyc/:userId/block-user — driver or operator; ends all their sessions.
 * Needs step-up and a reason of 5–500 characters (both enforced live since
 * 19 Dec 2026; doc 03 still says "no body").
 */
export async function blockUserAction(
  userId: string,
  reason: string,
): Promise<ActionResult<BlockResult>> {
  try {
    if (reasonProblem(reason))
      throw new ServiceError("VALIDATION", "Reason must be 5–500 characters", "reason");
    return {
      ok: true,
      data: blockResultOf(
        await adminFetchStepUp(`/kyc/${seg(userId)}/block-user`, "ACCOUNT_SECURITY_CHANGE", {
          method: "PATCH",
          body: { reason: reason.trim() },
        }),
      ),
    };
  } catch (error) {
    return actionError(error);
  }
}

/**
 * PATCH /kyc/:userId/unblock-user — restores the previous state; shows `note`
 * if returned. An operator needs step-up and a reason (400 without one, live
 * 19 Dec 2026); the panel always sends the reason.
 */
export async function unblockUserAction(
  userId: string,
  reason: string,
): Promise<ActionResult<BlockResult>> {
  try {
    if (reasonProblem(reason))
      throw new ServiceError("VALIDATION", "Reason must be 5–500 characters", "reason");
    return {
      ok: true,
      data: blockResultOf(
        await adminFetchStepUp(`/kyc/${seg(userId)}/unblock-user`, "ACCOUNT_SECURITY_CHANGE", {
          method: "PATCH",
          body: { reason: reason.trim() },
        }),
      ),
    };
  } catch (error) {
    return actionError(error);
  }
}
