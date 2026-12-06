/**
 * Real-API settings (api_plan.md §C). Server-side values only, except
 * `AUTH_SOURCE`, which screens read to hide demo-only parts.
 *
 * Nothing here needs an env var: the app builds and runs against the live API
 * by default, and `NEXT_PUBLIC_AUTH_SOURCE=demo` brings back the sample sign-in.
 */

export const API_BASE_URL = (
  process.env.RIDE_API_URL || "https://api-ride.deligo.pt/api/v1"
).replace(/\/+$/, "");

export type AuthSource = "api" | "demo";

/** `api` (default): real sign-in. `demo`: the prototype's sample accounts and 2FA code. */
export const AUTH_SOURCE: AuthSource =
  process.env.NEXT_PUBLIC_AUTH_SOURCE === "demo" ? "demo" : "api";

export const isApiAuth = () => AUTH_SOURCE === "api";

/**
 * The API's sign-in portal for this app (6 Dec 2026: one `/auth/login` for
 * every role, chosen by the `X-Auth-Portal` header). `admin` admits ADMIN and
 * SUPER_ADMIN accounts; any other role answers 403 "not authorized to sign in
 * to this app".
 */
export const AUTH_PORTAL = "admin";

/** Our own cookies (D1, D7). Prefixed per app: every localhost port shares cookies. */
export const ACCESS_COOKIE = "ride-admin-at";
export const REFRESH_COOKIE = "ride-admin-rt";

/** Refresh this long before the access token runs out (D3). */
export const REFRESH_EARLY_S = 60;

export const API_TIMEOUT_MS = 15_000;
