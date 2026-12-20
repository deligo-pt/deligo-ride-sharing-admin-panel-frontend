import { API_BASE_URL, API_TIMEOUT_MS } from "./config";
import { toServiceError, unreachable, type ApiErrorBody } from "./errors";

/**
 * The only place that calls the ride-sharing API (api_plan.md §C). Server side
 * only — from the proxy, server actions or route handlers, never the browser
 * (D1: tokens stay on our server).
 *
 * Returns the envelope's `data`; any non-2xx becomes a `ServiceError`.
 */
export type ApiRequest = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  /** Sent as `Authorization: Bearer …`. */
  accessToken?: string;
  /** The visitor's IP, so the API's per-IP limits count visitors, not our server. */
  clientIp?: string | null;
  /** Sent as `X-Auth-Portal` (sign-in, refresh, logout, signup code). */
  portal?: string;
  /**
   * Sent as `X-Step-Up-Token` (files, block, status changes); see
   * `step-up-request.ts`.
   */
  stepUpToken?: string;
  /** Sees the list `meta` (page, total…) of a successful answer. */
  onMeta?: (meta: Record<string, unknown> | null) => void;
  /** Sees the response headers, e.g. to read a `Set-Cookie`. */
  onHeaders?: (headers: Headers) => void;
  timeoutMs?: number;
};

export async function apiFetch<T>(path: string, request: ApiRequest = {}): Promise<T> {
  if (typeof window !== "undefined") throw new Error("apiFetch is server-only");
  const {
    method = request.body === undefined ? "GET" : "POST",
    body,
    accessToken,
    clientIp,
    portal,
    stepUpToken,
  } = request;

  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (clientIp) headers["X-Forwarded-For"] = clientIp;
  if (portal) headers["X-Auth-Portal"] = portal;
  if (stepUpToken) headers["X-Step-Up-Token"] = stepUpToken;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(request.timeoutMs ?? API_TIMEOUT_MS),
    });
  } catch (error) {
    throw unreachable(error);
  }

  request.onHeaders?.(response.headers);
  const json = (await response.json().catch(() => null)) as
    ({ data?: T; meta?: Record<string, unknown> } & ApiErrorBody) | null;
  if (!response.ok || json?.success === false) {
    throw toServiceError(response.status, json, response.headers.get("retry-after"));
  }
  request.onMeta?.(json?.meta ?? null);
  return (json?.data ?? null) as T;
}
