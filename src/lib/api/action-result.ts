import { ServiceError, type ServiceErrorCode } from "@/lib/service-error";

/**
 * Server actions can't throw our `ServiceError` to the browser (production
 * builds replace thrown errors with a generic one), so they return this and
 * the service function in the browser turns it back into a `ServiceError`.
 */
export type ActionError = {
  code: ServiceErrorCode;
  message: string;
  field?: string;
  details?: Record<string, string | number>;
};

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: ActionError };

export function actionError(error: unknown): { ok: false; error: ActionError } {
  if (error instanceof ServiceError) {
    return {
      ok: false,
      error: {
        code: error.code,
        message: error.message,
        field: error.field,
        details: error.details,
      },
    };
  }
  console.error(error);
  return { ok: false, error: { code: "NETWORK", message: "Unexpected server error" } };
}

/** In the browser: the data, or the action's error thrown again as a `ServiceError`. */
export function unwrap<T>(result: ActionResult<T>): T {
  if (result.ok) return result.data;
  const { code, message, field, details } = result.error;
  throw new ServiceError(code, message, field, details);
}
