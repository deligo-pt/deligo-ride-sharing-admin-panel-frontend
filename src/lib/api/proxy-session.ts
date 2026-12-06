import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, REFRESH_COOKIE, REFRESH_EARLY_S } from "./config";
import { secondsLeft } from "./jwt";
import { refreshTokens } from "./refresh";
import { clearedCookie, clearedTokenCookies, tokenCookies, type CookieWrite } from "./tokens";

/**
 * The proxy's half of the session (api_plan.md D3): refresh the access token
 * before the page or server action runs, so nothing downstream ever sees an
 * expired one.
 *
 * `prepareSession` runs first and may change the request's cookies;
 * `finishSession` copies the writes onto whatever response the proxy builds.
 */
export type SessionUpdate = { writes: CookieWrite[]; signedOut: boolean };

export const clientIpOf = (request: NextRequest) =>
  request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip");

export type SessionOptions = {
  /** The app's display cookie (who is signed in), read by the route rules. */
  displayCookie: string;
  /**
   * Real sign-in is live in this app: a display cookie without tokens is a
   * leftover (demo session, or the tokens expired) and counts as signed out.
   * Off while the app still signs in with demo accounts.
   */
  requireTokens: boolean;
};

const apply = (request: NextRequest, update: SessionUpdate) => {
  // The page / action in this same request must see the new state.
  for (const write of update.writes) {
    if (write.value) request.cookies.set(write.name, write.value);
    else request.cookies.delete(write.name);
  }
  return update;
};

export async function prepareSession(
  request: NextRequest,
  { displayCookie, requireTokens }: SessionOptions,
): Promise<SessionUpdate | null> {
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  const display = request.cookies.get(displayCookie)?.value;

  if (!refresh) {
    if (requireTokens && display) {
      return apply(request, {
        writes: [...clearedTokenCookies(), clearedCookie(displayCookie)],
        signedOut: true,
      });
    }
    return null;
  }
  // The browser already dropped the display cookie: a sign-out is under way.
  // Never refresh then — the rotation would race the logout call, and the API
  // treats a replayed refresh token as theft (signs out every device).
  if (!display) return null;

  const left = secondsLeft(request.cookies.get(ACCESS_COOKIE)?.value);
  if (left !== null && left > REFRESH_EARLY_S) return null;

  const outcome = await refreshTokens(refresh, clientIpOf(request));
  if (outcome.kind === "unavailable") return null;

  return apply(
    request,
    outcome.kind === "refreshed"
      ? { writes: tokenCookies(outcome.tokens), signedOut: false }
      : { writes: [...clearedTokenCookies(), clearedCookie(displayCookie)], signedOut: true },
  );
}

/**
 * Applies the writes to the browser (Set-Cookie) and, unless the response is a
 * redirect, forwards the changed request cookies downstream — the same headers
 * `NextResponse.next({ request: { headers } })` adds, copied onto the response
 * next-intl built.
 */
export function finishSession(
  request: NextRequest,
  response: NextResponse,
  update: SessionUpdate | null,
) {
  if (!update) return response;
  for (const { name, value, options } of update.writes) response.cookies.set(name, value, options);

  const isRedirect = response.status >= 300 && response.status < 400;
  if (!isRedirect) {
    const forwarded = NextResponse.next({ request: { headers: request.headers } });
    const OVERRIDE = "x-middleware-override-headers";
    const own = new Set((response.headers.get(OVERRIDE) ?? "").split(",").filter(Boolean));
    const names = new Set([
      ...own,
      ...(forwarded.headers.get(OVERRIDE) ?? "").split(",").filter(Boolean),
    ]);
    forwarded.headers.forEach((value, key) => {
      if (!key.startsWith("x-middleware-request-")) return;
      const name = key.slice("x-middleware-request-".length);
      // Keep what next-intl already forwards, except the cookies we changed.
      if (own.has(name) && name !== "cookie") return;
      response.headers.set(key, value);
    });
    response.headers.set(OVERRIDE, [...names].join(","));
  }
  return response;
}
