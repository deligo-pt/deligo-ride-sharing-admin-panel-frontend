"use client";

import { InlineAlert } from "@/components/feedback/inline-alert";
import type { ReviewProblem } from "./review-problem";

/** A `ReviewProblem` as an alert, with the API's reasons listed under it. */
export function ReviewProblemAlert({
  problem,
  className,
}: {
  problem: ReviewProblem | null;
  className?: string;
}) {
  if (!problem) return null;
  return (
    <InlineAlert tone="danger" className={className}>
      <p>{problem.message}</p>
      {problem.issues.length > 0 && (
        <ul className="mt-1 list-disc ps-4">
          {problem.issues.map((issue, i) => (
            <li key={`${issue.path}-${i}`}>{issue.message}</li>
          ))}
        </ul>
      )}
    </InlineAlert>
  );
}
