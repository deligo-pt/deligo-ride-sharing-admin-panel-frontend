"use client";

import { useState } from "react";
import { toast } from "sonner";
import { StatusBadge, statusValues } from "@/components/badges/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ServiceError } from "@/lib/service-error";
import { toServiceError } from "@/lib/api/errors";
import { OpenFileButton } from "./file-viewer";
import { ReasonDialog } from "./reason-dialog";
import { useReviewProblem, type ReviewProblem } from "./review-problem";
import { ReviewProblemAlert } from "./review-problem-alert";

/**
 * Design-system examples of the shared review pieces (admin_plan.md R1).
 * Dev page only. The private-file tester asks the real API for a link, so it
 * needs an admin session in this browser.
 */
const KINDS = [
  "registration",
  "kyc",
  "userAccount",
  "operator",
  "documentState",
  "documentRecord",
  "operatorDocument",
] as const;

export function ReviewGallery() {
  const problemOf = useReviewProblem();
  const [dialog, setDialog] = useState<null | "approve" | "reject" | "problem">(null);
  const [pending, setPending] = useState(false);
  const [fileId, setFileId] = useState("");

  const samples: Record<string, ReviewProblem> = {
    incomplete: problemOf(
      toServiceError(422, {
        code: "REGISTRATION_INCOMPLETE",
        message: "Registration incomplete",
        errorSources: [
          {
            path: "documents.IDENTITY_DOCUMENT",
            message: "IDENTITY_DOCUMENT is still awaiting verification",
          },
          { path: "documents.TAX_ID", message: "TAX_ID is still awaiting verification" },
        ],
      }),
    ),
    conflict: problemOf(
      toServiceError(409, { code: "CONFLICT", message: "A newer version of this document exists" }),
    ),
    storage: problemOf(toServiceError(503, { code: "PRIVATE_STORAGE_UNAVAILABLE", message: "x" })),
    rate: problemOf(new ServiceError("RATE_LIMITED", "x", undefined, { retryAfter: 60 })),
  };

  const fakeSave = (label: string) => {
    setPending(true);
    setTimeout(() => {
      setPending(false);
      setDialog(null);
      toast.success(label);
    }, 800);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        {KINDS.map((kind) => (
          <div key={kind} className="flex flex-wrap items-center gap-2">
            <code className="text-muted-foreground w-36 text-xs">{kind}</code>
            {statusValues(kind).map((value) => (
              <StatusBadge key={value} kind={kind} value={value} />
            ))}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <Button onClick={() => setDialog("approve")}>Approve (with note)</Button>
        <Button variant="destructive" onClick={() => setDialog("reject")}>
          Reject (reason 5–500)
        </Button>
        <Button variant="outline" onClick={() => setDialog("problem")}>
          Complete (422 example)
        </Button>
      </div>
      <ReasonDialog
        open={dialog === "approve"}
        title="Approve this driver's KYC?"
        description="Ana Silva can take rides once eligible. Approval doesn't complete the registration."
        confirmLabel="Approve KYC"
        withNote
        pending={pending}
        onConfirm={() => fakeSave("Approved (example)")}
        onClose={() => setDialog(null)}
      />
      <ReasonDialog
        open={dialog === "reject"}
        title="Reject this document?"
        description="The driver sees your reason and can send a new copy."
        confirmLabel="Reject"
        tone="destructive"
        needsReason
        warning="Rejecting the only copy sets KYC to Rejected."
        pending={pending}
        onConfirm={({ reason }) => fakeSave(`Rejected: ${reason}`)}
        onClose={() => setDialog(null)}
      />
      <ReasonDialog
        open={dialog === "problem"}
        title="Complete the registration?"
        confirmLabel="Complete"
        problem={samples.incomplete}
        onConfirm={() => undefined}
        onClose={() => setDialog(null)}
      />

      <div className="grid gap-3 md:grid-cols-2">
        {Object.entries(samples).map(([key, problem]) => (
          <ReviewProblemAlert key={key} problem={problem} />
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <OpenFileButton
          file={{ label: "Image by URL (logo)", url: "/deligo-logo.png", mimeType: "image/png" }}
        />
        <OpenFileButton
          file={{
            label: "PDF layout (sample link)",
            url: "/example.pdf",
            mimeType: "application/pdf",
          }}
        />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="review-file-id">Private driver file id (needs an admin session)</Label>
          <div className="flex gap-2">
            <Input
              id="review-file-id"
              value={fileId}
              onChange={(e) => setFileId(e.target.value.trim())}
              placeholder="file id from /driver-documents"
              className="w-80"
            />
            <OpenFileButton
              disabled={!fileId}
              file={{ label: "Private file", fileId: fileId || "-", legacyUrl: null }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
