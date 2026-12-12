import { ServiceError, type ServiceErrorCode } from "@/lib/service-error";

/**
 * API error envelope → the app's `ServiceError` (api_plan.md §C).
 * `{ success: false, statusCode, message, code, errorSources: [{ path, message }] }`
 *
 * The API's English `message` is kept (screens show translated text by code,
 * but some 403s — wrong app, suspended, pending — differ only by message).
 */
export type ApiErrorBody = {
  success?: boolean;
  statusCode?: number;
  message?: string;
  code?: string;
  errorSources?: { path?: string; message?: string }[];
};

const BY_STATUS: Record<number, ServiceErrorCode> = {
  400: "VALIDATION",
  401: "UNAUTHORIZED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  422: "VALIDATION",
  429: "RATE_LIMITED",
};

export function toServiceError(
  status: number,
  body: ApiErrorBody | null | undefined,
  retryAfterHeader?: string | null,
): ServiceError {
  const code: ServiceErrorCode = BY_STATUS[status] ?? "NETWORK";
  const source = body?.errorSources?.find((s) => s.path) ?? body?.errorSources?.[0];
  const message = (status === 422 && source?.message) || body?.message || `HTTP ${status}`;
  const details: Record<string, string | number> = { status };
  if (body?.code) details.apiCode = body.code;
  // Every reason, for screens that list them (e.g. 422 REGISTRATION_INCOMPLETE).
  const sources = (body?.errorSources ?? []).filter((s) => s?.message);
  if (sources.length)
    details.issues = JSON.stringify(
      sources.map((s) => ({ path: s.path ?? "", message: s.message ?? "" })),
    );
  if (code === "RATE_LIMITED") {
    const seconds = Number(retryAfterHeader);
    details.retryAfter = Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : 900;
  }
  return new ServiceError(code, message, source?.path || undefined, details);
}

/** Fetch failed (DNS, offline, timeout) — no response at all. */
export const unreachable = (cause: unknown) =>
  new ServiceError(
    "NETWORK",
    cause instanceof Error && cause.name === "TimeoutError"
      ? "The API did not answer in time"
      : "The API could not be reached",
    undefined,
    { status: 0 },
  );

/** The API's reasons kept by `toServiceError` (`details.issues`), or []. */
export function errorIssues(
  error: { details?: Record<string, string | number> } | null | undefined,
): { path: string; message: string }[] {
  const raw = error?.details?.issues;
  if (typeof raw !== "string") return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter(
          (x): x is { path: string; message: string } =>
            !!x && typeof x.path === "string" && typeof x.message === "string",
        )
      : [];
  } catch {
    return [];
  }
}
