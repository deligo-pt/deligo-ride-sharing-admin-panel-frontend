import type { ActionResult } from "@/lib/api/action-result";
import type { MyProfile } from "@/lib/api/review-types";

export type { MyProfile } from "@/lib/api/review-types";

/** The signed-in admin's own account (plan PA3), real API only. */
const profile = () => import("@/lib/api/actions/profile");

async function run<T>(call: Promise<ActionResult<T>>): Promise<T> {
  const { unwrap } = await import("@/lib/api/action-result");
  return unwrap(await call);
}

export const getMyProfile = async (): Promise<MyProfile> =>
  run((await profile()).getMyProfileAction());
