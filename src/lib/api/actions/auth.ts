"use server";

import { cookies } from "next/headers";
import { ServiceError, isServiceError } from "@/lib/service-error";
import { SESSION_COOKIE, type Session } from "@/lib/session";
import type { MfaSetupDone, SignInResult } from "@/types/auth";
import { actionError, type ActionResult } from "../action-result";
import { completeSignIn, clientIp, write, type ApiUser } from "../admin-session";
import { apiFetch } from "../client";
import { clearStepUp } from "../step-up-request";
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

/** `/auth/login`: signed in, a code to enter, or an authenticator app to set up first. */
type LoginAnswer = {
  user?: ApiUser;
  tokens?: ApiTokens;
  mfaChallengeToken?: string;
  mfaEnrollmentToken?: string;
};

/** How long the API accepts `mfaChallengeToken`. */
const MFA_CHALLENGE_MS = 5 * 60_000;

export async function signInAction(input: {
  email: string;
  password: string;
}): Promise<ActionResult<SignInResult>> {
  try {
    let fromCookie: string | undefined;
    // One login for every role since 6 Dec 2026; the portal admits ADMIN and
    // SUPER_ADMIN (others → 403 "not authorized to sign in").
    const login = await apiFetch<LoginAnswer>("/auth/login", {
      body: {
        email: input.email.trim(),
        password: input.password,
        includeRefreshToken: true,
      },
      clientIp: await clientIp(),
      portal: AUTH_PORTAL,
      onHeaders: (h) => (fromCookie = refreshCookieOf(h, AUTH_PORTAL)),
    });
    if (login.mfaChallengeToken) {
      return {
        ok: true,
        data: {
          status: "OTP_REQUIRED",
          challenge: {
            // Useless without the code, and gone after 5 minutes.
            id: login.mfaChallengeToken,
            method: "TOTP",
            sentTo: input.email.trim(),
            expiresAt: new Date(Date.now() + MFA_CHALLENGE_MS).toISOString(),
            resendAt: null,
          },
        },
      };
    }
    if (login.mfaEnrollmentToken) {
      const key = await apiFetch<{ secret?: string; otpauthUrl?: string }>("/security/mfa/setup", {
        body: { mfaEnrollmentToken: login.mfaEnrollmentToken },
        clientIp: await clientIp(),
        portal: AUTH_PORTAL,
      });
      if (!key?.secret || !key.otpauthUrl)
        throw new ServiceError("NETWORK", "The API gave no authenticator key");
      return {
        ok: true,
        data: {
          status: "MFA_SETUP_REQUIRED",
          setup: {
            enrollmentToken: login.mfaEnrollmentToken,
            email: input.email.trim(),
            secret: key.secret,
            otpauthUrl: key.otpauthUrl,
          },
        },
      };
    }
    if (!login.user || !login.tokens)
      throw new ServiceError("NETWORK", "Unexpected sign-in answer from the API");
    const session = await completeSignIn(login.user, login.tokens, fromCookie);
    return { ok: true, data: { status: "SIGNED_IN", session } };
  } catch (error) {
    return actionError(loginError(error));
  }
}

/**
 * Step 2, `POST /auth/login/mfa`: the code from the authenticator app, or one
 * recovery code (never both). The body takes only these keys; the refresh token comes as the API's cookie.
 * 401 AUTH_MFA_INVALID (wrong or already used code) → `code`; any other 401
 * (the challenge ran out) → `expired`; 5 tries in 15 minutes → RATE_LIMITED.
 */
export async function verifyMfaAction(input: {
  challengeToken: string;
  code: string;
  recovery?: boolean;
}): Promise<ActionResult<Session>> {
  try {
    let fromCookie: string | undefined;
    const login = await apiFetch<{ user: ApiUser; tokens: ApiTokens }>("/auth/login/mfa", {
      body: {
        mfaChallengeToken: input.challengeToken,
        [input.recovery ? "recoveryCode" : "code"]: input.code.trim(),
      },
      clientIp: await clientIp(),
      portal: AUTH_PORTAL,
      onHeaders: (h) => (fromCookie = refreshCookieOf(h, AUTH_PORTAL)),
    });
    return { ok: true, data: await completeSignIn(login.user, login.tokens, fromCookie, true) };
  } catch (error) {
    // 422: not even the shape of a code.
    if (isServiceError(error) && error.code === "VALIDATION")
      return actionError(new ServiceError("VALIDATION", error.message, "code", error.details));
    return actionError(codeError(error));
  }
}

/** 401 AUTH_MFA_INVALID → `code`; any other 401 (the token ran out) → `expired`. */
function codeError(error: unknown): unknown {
  if (!isServiceError(error) || error.code !== "UNAUTHORIZED") return loginError(error);
  return error.details?.apiCode === "AUTH_MFA_INVALID"
    ? new ServiceError("VALIDATION", error.message, "code", error.details)
    : new ServiceError("CONFLICT", error.message, "expired", error.details);
}

/**
 * First sign-in, `POST /security/mfa/verify`: the first code from the new
 * authenticator app turns it on, signs the admin in and returns the recovery
 * codes, once.
 */
export async function confirmMfaSetupAction(input: {
  enrollmentToken: string;
  code: string;
}): Promise<ActionResult<MfaSetupDone>> {
  try {
    let fromCookie: string | undefined;
    const done = await apiFetch<{ recoveryCodes?: string[]; user: ApiUser; tokens: ApiTokens }>(
      "/security/mfa/verify",
      {
        body: { mfaEnrollmentToken: input.enrollmentToken, code: input.code },
        clientIp: await clientIp(),
        portal: AUTH_PORTAL,
        onHeaders: (h) => (fromCookie = refreshCookieOf(h, AUTH_PORTAL)),
      },
    );
    const session = await completeSignIn(done.user, done.tokens, fromCookie, true);
    return { ok: true, data: { recoveryCodes: done.recoveryCodes ?? [], session } };
  } catch (error) {
    // 409: the key was replaced or already confirmed. Signing in again gives a new one.
    if (isServiceError(error) && error.code === "CONFLICT")
      return actionError(new ServiceError("CONFLICT", error.message, "expired", error.details));
    return actionError(codeError(error));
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
  await clearStepUp();
  return { ok: true, data: null };
}
