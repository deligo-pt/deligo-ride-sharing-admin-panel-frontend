"use server";

import { cookies } from "next/headers";
import { ServiceError } from "@/lib/service-error";
import { actionError, type ActionResult } from "../action-result";
import { clientIp } from "../admin-session";
import { apiFetch } from "../client";
import { ACCESS_COOKIE } from "../config";

/**
 * The review queue on the real API (6 Dec 2026), Postman
 * "06 - Admin Panel > KYC and onboarding review": Drivers with submitted KYC
 * and TVDE Operators with a submitted application. ADMIN and SUPER_ADMIN.
 */

export type ReviewRole = "TVDE_OPERATOR" | "DRIVER";

export type ReviewDocument = { id: string; type: string; url: string; status: string };

export type ReviewItem = {
  /** The user id: what approve / reject take. */
  userId: string;
  role: string;
  email: string;
  name: string;
  phone: string;
  status: string;
  submittedAt: string | null;
  createdAt: string;
  /** Operators only. */
  company?: {
    legalName: string;
    tradingName: string;
    nif: string;
    imtLicenceNumber: string;
    contactEmail: string;
    contactPhone: string;
  };
  documents: ReviewDocument[];
};

const s = (v: unknown) => (typeof v === "string" ? v : "");

async function context() {
  const accessToken = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!accessToken) throw new ServiceError("UNAUTHORIZED", "Not signed in");
  return { accessToken, clientIp: await clientIp() };
}

/** One queue entry, read defensively (only the operator shape was seen live). */
function itemOf(raw: Record<string, unknown>): ReviewItem {
  const op = (raw.tvdeOperatorProfile ?? null) as Record<string, unknown> | null;
  const driver = (raw.driverProfile ?? null) as Record<string, unknown> | null;
  const profile = op ?? driver ?? {};
  const docList = (Array.isArray(profile.documents) ? profile.documents : []) as Record<
    string,
    unknown
  >[];
  const documents = docList
    .filter((d) => d.isCurrent !== false)
    .map((d) => ({
      id: s(d.id),
      type: s(d.type) || s(d.documentType),
      url: s(d.fileUrl) || s(d.documentUrl) || s(d.url),
      status: s(d.status),
    }))
    .filter((d) => d.type);
  const name = `${s(raw.firstName)} ${s(raw.lastName)}`.trim();
  return {
    userId: s(raw.id),
    role: s(raw.role),
    email: s(raw.email),
    name,
    phone: s(raw.phone),
    status: s(raw.status),
    submittedAt: s(profile.submittedAt) || null,
    createdAt: s(raw.createdAt),
    company: op
      ? {
          legalName: s(op.legalCompanyName),
          tradingName: s(op.tradingName),
          nif: s(op.nif),
          imtLicenceNumber: s(op.imtLicenceNumber),
          contactEmail: s(op.contactEmail),
          contactPhone: s(op.contactPhone),
        }
      : undefined,
    documents,
  };
}

export async function listReviewsAction(role: ReviewRole): Promise<ActionResult<ReviewItem[]>> {
  try {
    const ctx = await context();
    const data = await apiFetch<{ items?: unknown[] } | unknown[]>(
      `/kyc/pending?role=${role}&page=1&limit=50`,
      ctx,
    );
    const items = Array.isArray(data) ? data : (data.items ?? []);
    return {
      ok: true,
      data: items
        .filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
        .map(itemOf),
    };
  } catch (error) {
    return actionError(error);
  }
}

/** PATCH /kyc/{userId}/accept-user: activates the account. */
export async function approveUserAction(userId: string): Promise<ActionResult<null>> {
  try {
    await apiFetch(`/kyc/${encodeURIComponent(userId)}/accept-user`, {
      method: "PATCH",
      ...(await context()),
    });
    return { ok: true, data: null };
  } catch (error) {
    return actionError(error);
  }
}

/** PATCH /kyc/{userId}/reject-user: the reason (5–500 characters) is shown to the applicant. */
export async function rejectUserAction(
  userId: string,
  reason: string,
): Promise<ActionResult<null>> {
  try {
    const rejectionReason = reason.trim();
    if (rejectionReason.length < 5 || rejectionReason.length > 500)
      throw new ServiceError("VALIDATION", "Reason must be 5–500 characters", "reason");
    await apiFetch(`/kyc/${encodeURIComponent(userId)}/reject-user`, {
      method: "PATCH",
      body: { rejectionReason },
      ...(await context()),
    });
    return { ok: true, data: null };
  } catch (error) {
    return actionError(error);
  }
}
