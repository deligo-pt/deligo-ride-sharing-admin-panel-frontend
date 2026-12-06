"use server";

import { cookies } from "next/headers";
import { ServiceError, isServiceError } from "@/lib/service-error";
import { SESSION_COOKIE, type Session } from "@/lib/session";
import { actionError, type ActionResult } from "../action-result";
import { completeSignIn, clientIp, write, type ApiUser } from "../admin-session";
import { apiFetch } from "../client";
import { ACCESS_COOKIE, AUTH_PORTAL, REFRESH_COOKIE } from "../config";
import { clearedCookie, clearedTokenCookies, refreshCookieOf, type ApiTokens } from "../tokens";

/**
 * Admin sign-in and sign-out against the real API (api_plan.md A3). Server
 * actions: the tokens are set as httpOnly cookies here and never reach the
 * browser (D1). `services/auth.ts` turns the `ActionResult` back into data
 * or a `ServiceError`.
 */

/**
 * Errors named by `field` like the demo's: 401 → `credentials`; 403 "not
 * authorized to sign in to this app" → `wrongApp` (fleet, driver, customer);
 * any other 403 → `disabled` (suspended, deactivated) or `invited`
 * (PENDING_VERIFICATION: the invitation's password isn't set yet).
 */
function loginError(error: unknown): unknown {
  if (!isServiceError(error)) return error;
  if (error.code === "UNAUTHORIZED")
    return new ServiceError("VALIDATION", error.message, "credentials", error.details);
  if (error.code === "FORBIDDEN") {
    const field = /not authorized to sign in/i.test(error.message)
      ? "wrongApp"
      : /pending/i.test(error.message)
        ? "invited"
        : "disabled";
    return new ServiceError("FORBIDDEN", error.message, field, error.details);
  }
  return error;
}

export async function signInAction(input: {
  email: string;
  password: string;
  rememberMe: boolean;
}): Promise<ActionResult<Session>> {
  try {
    let fromCookie: string | undefined;
    // One login for every role since 6 Dec 2026; the portal admits ADMIN and
    // SUPER_ADMIN (others → 403 "not authorized to sign in").
    const login = await apiFetch<{ user: ApiUser; tokens: ApiTokens }>("/auth/login", {
      body: {
        email: input.email.trim(),
        password: input.password,
        rememberMe: input.rememberMe,
        includeRefreshToken: true,
      },
      clientIp: await clientIp(),
      portal: AUTH_PORTAL,
      onHeaders: (h) => (fromCookie = refreshCookieOf(h, AUTH_PORTAL)),
    });
    return { ok: true, data: await completeSignIn(login.user, login.tokens, fromCookie) };
  } catch (error) {
    return actionError(loginError(error));
  }
}

/** Ends the session at the API (best effort) and always clears our cookies. */
export async function signOutAction(): Promise<ActionResult<null>> {
  const jar = await cookies();
  const accessToken = jar.get(ACCESS_COOKIE)?.value;
  const refreshToken = jar.get(REFRESH_COOKIE)?.value;
  if (accessToken || refreshToken) {
    await apiFetch("/auth/logout", {
      body: refreshToken ? { refreshToken } : {},
      accessToken,
      clientIp: await clientIp(),
      portal: AUTH_PORTAL,
    }).catch(() => undefined);
  }
  await write([...clearedTokenCookies(), clearedCookie(SESSION_COOKIE)]);
  return { ok: true, data: null };
}
