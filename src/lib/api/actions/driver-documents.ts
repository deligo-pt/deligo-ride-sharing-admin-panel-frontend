"use server";

import { ServiceError } from "@/lib/service-error";
import { actionError, type ActionResult } from "../action-result";
import { adminFetch, adminFetchPage, pageOf, queryOf, seg } from "../admin-request";
import {
  NOTE_MAX,
  RECORD_TYPES,
  documentRecordOf,
  fileLinkOf,
  isoDateOf,
  outcomeOf,
  reasonProblem,
  type DocumentRecord,
  type FileLink,
  type Outcome,
  type Paged,
} from "../review-types";
import { adminFetchStepUp } from "../step-up-request";

/**
 * Private driver documents, guide §4. Postman "06 - Admin Panel > Driver
 * Documents review": "Private documents awaiting review (queue check)",
 * "Approve pending Driver document 1 of 5" …
 */

/** Every version of a driver's documents (newest first per type), GET /driver-documents/drivers/:id. */
export async function listDriverDocumentsAction(
  driverProfileId: string,
  options: { type?: string; reconciliationRequired?: boolean; page?: number; limit?: number } = {},
): Promise<ActionResult<Paged<DocumentRecord>>> {
  try {
    const type = (RECORD_TYPES as readonly string[]).includes(options.type ?? "")
      ? options.type
      : undefined;
    const q = queryOf({
      type,
      reconciliationRequired: options.reconciliationRequired,
      ...pageOf(options.page, options.limit, 100),
    });
    return {
      ok: true,
      data: await adminFetchPage(
        `/driver-documents/drivers/${seg(driverProfileId)}${q}`,
        "items",
        (x) => documentRecordOf(x, { driverProfileId }),
      ),
    };
  } catch (error) {
    return actionError(error);
  }
}

/** Documents waiting for review across all drivers, oldest first. */
export async function listPendingDocumentsAction(
  page?: number,
  limit?: number,
): Promise<ActionResult<Paged<DocumentRecord>>> {
  try {
    const q = queryOf(pageOf(page, limit, 20));
    return {
      ok: true,
      data: await adminFetchPage(`/driver-documents/records/pending${q}`, "items", (x) =>
        documentRecordOf(x),
      ),
    };
  } catch (error) {
    return actionError(error);
  }
}

/**
 * A link to one private file, asked for when the file is opened. It lasts
 * about 2 minutes; the screen uses it as returned and never keeps it.
 * 409 LEGACY_FILE → open the record's `legacyUrl` instead. Needs step-up.
 */
export async function fileLinkAction(fileId: string): Promise<ActionResult<FileLink>> {
  try {
    const link = fileLinkOf(
      await adminFetchStepUp(
        `/driver-documents/files/${seg(fileId)}/download-url`,
        "SENSITIVE_DATA_ACCESS",
      ),
    );
    if (!/^https:\/\//.test(link.url))
      throw new ServiceError("NETWORK", "No download link returned");
    return { ok: true, data: link };
  } catch (error) {
    return actionError(error);
  }
}

/** Approve or reject one document version. Approving does not approve KYC. */
export async function reviewDocumentAction(
  recordId: string,
  decision: "APPROVED" | "REJECTED",
  reason?: string,
): Promise<ActionResult<{ outcome: Outcome; record: DocumentRecord }>> {
  try {
    if (decision !== "APPROVED" && decision !== "REJECTED")
      throw new ServiceError("VALIDATION", "Unknown decision", "decision");
    if (decision === "REJECTED" && reasonProblem(reason ?? ""))
      throw new ServiceError("VALIDATION", "Reason must be 5–500 characters", "reason");
    const data = await adminFetch<Record<string, unknown> | null>(
      `/driver-documents/records/${seg(recordId)}/review`,
      {
        method: "PATCH",
        body:
          decision === "REJECTED" ? { decision, rejectionReason: reason!.trim() } : { decision },
      },
    );
    return { ok: true, data: { outcome: outcomeOf(data), record: documentRecordOf(data?.record) } };
  } catch (error) {
    return actionError(error);
  }
}

export type ReconcileInput = {
  reconciliationNote?: string;
  documentNumber?: string;
  /** `YYYY-MM-DD` */
  issuedAt?: string;
  /** `YYYY-MM-DD` */
  expiresAt?: string;
};

/** Clears the reconciliation flag on an older document (fields optional; `{}` is valid). */
export async function reconcileDocumentAction(
  recordId: string,
  input: ReconcileInput,
): Promise<ActionResult<{ outcome: Outcome; record: DocumentRecord }>> {
  try {
    const body: Record<string, string> = {};
    const note = input.reconciliationNote?.trim();
    if (note) {
      if (note.length > NOTE_MAX)
        throw new ServiceError("VALIDATION", "Note too long", "reconciliationNote");
      body.reconciliationNote = note;
    }
    if (input.documentNumber?.trim()) body.documentNumber = input.documentNumber.trim();
    for (const key of ["issuedAt", "expiresAt"] as const) {
      if (!input[key]) continue;
      const iso = isoDateOf(input[key]!);
      if (!iso) throw new ServiceError("VALIDATION", "Invalid date", key);
      body[key] = iso;
    }
    const data = await adminFetch<Record<string, unknown> | null>(
      `/driver-documents/records/${seg(recordId)}/reconcile`,
      { method: "PATCH", body },
    );
    return { ok: true, data: { outcome: outcomeOf(data), record: documentRecordOf(data?.record) } };
  } catch (error) {
    return actionError(error);
  }
}
