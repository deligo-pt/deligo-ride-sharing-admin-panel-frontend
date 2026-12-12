"use server";

import { ServiceError } from "@/lib/service-error";
import { actionError, type ActionResult } from "../action-result";
import { adminFetch, seg } from "../admin-request";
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
    const data = await adminFetch(`/kyc/profiles/${seg(driverProfileId)}/review`, {
      method: "PATCH",
      body,
    });
    return { ok: true, data: kycDecisionOf(data) };
  } catch (error) {
    return actionError(error);
  }
}

/** PATCH /kyc/:userId/block-user — driver or operator; ends all their sessions. */
export async function blockUserAction(userId: string): Promise<ActionResult<BlockResult>> {
  try {
    return {
      ok: true,
      data: blockResultOf(await adminFetch(`/kyc/${seg(userId)}/block-user`, { method: "PATCH" })),
    };
  } catch (error) {
    return actionError(error);
  }
}

/** PATCH /kyc/:userId/unblock-user — restores the previous state; shows `note` if returned. */
export async function unblockUserAction(userId: string): Promise<ActionResult<BlockResult>> {
  try {
    return {
      ok: true,
      data: blockResultOf(
        await adminFetch(`/kyc/${seg(userId)}/unblock-user`, { method: "PATCH" }),
      ),
    };
  } catch (error) {
    return actionError(error);
  }
}
