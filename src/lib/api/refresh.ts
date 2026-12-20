import { apiFetch } from "./client";
import { AUTH_PORTAL } from "./config";
import { fromApiTokens, refreshCookieOf, type ApiTokens, type Tokens } from "./tokens";
import { isServiceError } from "@/lib/service-error";

/**
 * Token refresh, one at a time (api_plan.md D3).
 *
 * The API rotates the refresh token on every use and treats a second use of
 * the old one as theft — it then signs the user out on every device. So:
 * - concurrent callers with the same refresh token share one request, and
 * - the result stays cached for a short while, so a request that left the
 *   browser with the old cookie before the new one arrived gets the same new
 *   pair instead of replaying the old token.
 * Per server instance only; across instances see §E / Q4.
 */
export type RefreshOutcome =
  | { kind: "refreshed"; tokens: Tokens }
  /** The refresh token is no longer accepted (expired, revoked, account blocked): sign out. */
  | { kind: "signed-out"; reason: string }
  /** The API could not be reached: keep the session, try again on the next request. */
  | { kind: "unavailable" };

const REUSE_WINDOW_MS = 30_000;
const recent = new Map<string, { at: number; outcome: Promise<RefreshOutcome> }>();

export function refreshTokens(
  refreshToken: string,
  clientIp?: string | null,
): Promise<RefreshOutcome> {
  const now = Date.now();
  for (const [key, entry] of recent) if (now - entry.at > REUSE_WINDOW_MS) recent.delete(key);

  const cached = recent.get(refreshToken);
  if (cached) return cached.outcome;

  // `X-Auth-Portal` picks the portal's session (6 Dec 2026); the token goes in
  // the body because the API's own `rt_<portal>` cookie never reaches us.
  // The new refresh token can come in the body or only as that cookie (19 Dec 2026).
  let fromCookie: string | undefined;
  const outcome = apiFetch<{ tokens: ApiTokens }>("/auth/refresh", {
    body: { refreshToken, includeRefreshToken: true },
    clientIp,
    portal: AUTH_PORTAL,
    onHeaders: (h) => (fromCookie = refreshCookieOf(h, AUTH_PORTAL)),
  })
    .then((data): RefreshOutcome => {
      // The old token is used up: without a new one the session can't go on.
      if (!data.tokens.refreshToken && !fromCookie)
        return { kind: "signed-out", reason: "The API gave no new refresh token" };
      return { kind: "refreshed", tokens: fromApiTokens(data.tokens, fromCookie) };
    })
    .catch((error: unknown): RefreshOutcome =>
      isServiceError(error) && (error.code === "UNAUTHORIZED" || error.code === "FORBIDDEN")
        ? { kind: "signed-out", reason: error.message }
        : { kind: "unavailable" },
    );
  recent.set(refreshToken, { at: now, outcome });
  return outcome;
}
