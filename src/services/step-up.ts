import { unwrap } from "@/lib/api/action-result";
import type { StepUpScope } from "@/lib/api/step-up";

/** Sends the code; the token stays in an httpOnly cookie (module 4 plan MA1). */
export async function confirmStepUp(scope: StepUpScope, code: string): Promise<null> {
  const { stepUpAction } = await import("@/lib/api/actions/step-up");
  return unwrap(await stepUpAction(scope, code));
}
