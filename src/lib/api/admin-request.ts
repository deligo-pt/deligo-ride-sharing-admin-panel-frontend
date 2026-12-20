import { cookies } from "next/headers";
import { ServiceError } from "@/lib/service-error";
import { clientIp } from "./admin-session";
import { apiFetch, type ApiRequest } from "./client";
import { ACCESS_COOKIE } from "./config";
import { pagedOf, type ApiMeta, type Paged } from "./review-types";

/**
 * Calls to the API as the signed-in admin, for the review actions (admin_plan.md R0).
 * Plain server module (no "use server"), so the browser can't call it directly.
 */
export async function adminContext() {
  const accessToken = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!accessToken) throw new ServiceError("UNAUTHORIZED", "Not signed in");
  return { accessToken, clientIp: await clientIp() };
}

export async function adminFetch<T>(path: string, request: ApiRequest = {}): Promise<T> {
  return apiFetch<T>(path, { ...request, ...(await adminContext()) });
}

/** A list answer `{ data: { [key]: [...] }, meta }` or `{ data: [...], meta }` → `Paged`, each item mapped. */
export async function adminFetchPage<T>(
  path: string,
  key: string,
  map: (item: unknown) => T,
): Promise<Paged<T>> {
  let meta: ApiMeta | null = null;
  const data = await adminFetch<Record<string, unknown> | unknown[] | null>(path, {
    onMeta: (m) => (meta = m as ApiMeta | null),
  });
  const raw = Array.isArray(data) ? data : data?.[key];
  return pagedOf(Array.isArray(raw) ? raw.map(map) : [], meta);
}

/** `?a=1&b=x` from the values that are set. */
export function queryOf(values: Record<string, string | number | boolean | undefined>) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(values))
    if (v !== undefined && v !== "") params.set(k, String(v));
  const query = params.toString();
  return query ? `?${query}` : "";
}

/** Page and limit within the API's bounds (1–100). */
export function pageOf(page: number | undefined, limit: number | undefined, fallbackLimit: number) {
  const p = Number.isInteger(page) && page! >= 1 ? page! : 1;
  const l = Number.isInteger(limit) && limit! >= 1 ? Math.min(limit!, 100) : fallbackLimit;
  return { page: p, limit: l };
}

/** Path segment for an id from the browser. */
export const seg = (id: string) => {
  if (!id || id.length > 100) throw new ServiceError("VALIDATION", "Invalid id", "id");
  return encodeURIComponent(id);
};
