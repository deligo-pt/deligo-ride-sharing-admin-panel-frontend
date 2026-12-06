import type { ReviewItem, ReviewRole } from "@/lib/api/actions/reviews";

export type { ReviewItem, ReviewRole } from "@/lib/api/actions/reviews";

/**
 * Applications waiting for a decision (real API only; api_plan.md, 6 Dec 2026).
 * Server actions are imported lazily, like the admin invitation.
 */
const actions = () => import("@/lib/api/actions/reviews");
const unwrapOf = async () => (await import("@/lib/api/action-result")).unwrap;

export async function listReviews(role: ReviewRole): Promise<ReviewItem[]> {
  const [{ listReviewsAction }, unwrap] = await Promise.all([actions(), unwrapOf()]);
  return unwrap(await listReviewsAction(role));
}

export async function approveApplicant(userId: string): Promise<null> {
  const [{ approveUserAction }, unwrap] = await Promise.all([actions(), unwrapOf()]);
  return unwrap(await approveUserAction(userId));
}

export async function rejectApplicant(v: { userId: string; reason: string }): Promise<null> {
  const [{ rejectUserAction }, unwrap] = await Promise.all([actions(), unwrapOf()]);
  return unwrap(await rejectUserAction(v.userId, v.reason));
}
