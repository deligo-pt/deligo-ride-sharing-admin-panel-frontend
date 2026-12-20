"use client";

import { create } from "zustand";
import { stepUpScopeOf, type StepUpScope } from "@/lib/api/step-up";
import { ServiceError } from "@/lib/service-error";

/**
 * The open "confirm it's you" question (module 4 plan MA1), shown by
 * `StepUpDialog`. One at a time: calls needing the same scope share it, a call
 * for another scope waits for its turn.
 */
type Question = {
  scope: StepUpScope;
  answer: Promise<boolean>;
  settle: (confirmed: boolean) => void;
};

export const useStepUp = create<{ question: Question | null }>()(() => ({ question: null }));

async function confirmIdentity(scope: StepUpScope): Promise<boolean> {
  for (;;) {
    const open = useStepUp.getState().question;
    if (!open) break;
    if (open.scope === scope) return open.answer;
    await open.answer;
  }
  let resolve!: (confirmed: boolean) => void;
  const answer = new Promise<boolean>((r) => (resolve = r));
  const settle = (confirmed: boolean) => {
    useStepUp.setState({ question: null });
    resolve(confirmed);
  };
  useStepUp.setState({ question: { scope, answer, settle } });
  return answer;
}

/**
 * Runs a call; when the API asks for step-up, asks the admin for a code and
 * runs it once more. Cancelled → FORBIDDEN with `apiCode: STEP_UP_CANCELLED`.
 */
export async function withStepUp<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error) {
    const scope = stepUpScopeOf(error);
    if (!scope) throw error;
    if (!(await confirmIdentity(scope)))
      throw new ServiceError("FORBIDDEN", "Identity not confirmed", undefined, {
        apiCode: "STEP_UP_CANCELLED",
      });
    return call();
  }
}
