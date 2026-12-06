import { ACCESS_COOKIE, REFRESH_COOKIE } from "./config";
import { jwtExpiry } from "./jwt";

/**
 * Our token cookies (api_plan.md D1). httpOnly: browser JavaScript never sees
 * a token. Lifetimes follow the tokens' own `exp`, so "Keep me signed in"
 * (30-day refresh token) needs no extra cookie.
 */
export type Tokens = { accessToken: string; refreshToken: string };

/** The token pair as the API returns it with `includeRefreshToken: true`. */
export type ApiTokens = { accessToken: string; refreshToken?: string; expiresIn: number };

export type CookieWrite = {
  name: string;
  value: string;
  options: {
    httpOnly: boolean;
    secure: boolean;
    sameSite: "lax";
    path: string;
    maxAge: number;
  };
};

const base = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

function maxAgeFor(token: string, fallback: number) {
  const exp = jwtExpiry(token);
  return exp === null ? fallback : Math.max(0, exp - Math.floor(Date.now() / 1000));
}

/** The cookie writes for a fresh pair (login, verify, refresh). */
export function tokenCookies(tokens: Tokens): CookieWrite[] {
  return [
    {
      name: ACCESS_COOKIE,
      value: tokens.accessToken,
      options: { ...base, maxAge: maxAgeFor(tokens.accessToken, 900) },
    },
    {
      name: REFRESH_COOKIE,
      value: tokens.refreshToken,
      options: { ...base, maxAge: maxAgeFor(tokens.refreshToken, 86_400) },
    },
  ];
}

/**
 * The display cookie (D6): who is signed in, for the proxy, layouts and the
 * top bar. Not a secret, so readable by the browser like the demo's; it lives
 * as long as the refresh token.
 */
export function displayCookie(name: string, value: string, maxAge: number): CookieWrite {
  return { name, value, options: { ...base, httpOnly: false, maxAge } };
}

/** A write that deletes a non-httpOnly cookie (the display cookie). */
export function clearedCookie(name: string): CookieWrite {
  return { name, value: "", options: { ...base, httpOnly: false, maxAge: 0 } };
}

/** Writes that delete both token cookies. */
export function clearedTokenCookies(): CookieWrite[] {
  return [ACCESS_COOKIE, REFRESH_COOKIE].map((name) => ({
    name,
    value: "",
    options: { ...base, maxAge: 0 },
  }));
}

/**
 * API pair → ours; the API must have been asked for the refresh token (D2).
 * `fromCookie`: the refresh token the API also set as its `rt_<portal>`
 * cookie, used when the JSON leaves it out.
 */
export function fromApiTokens(tokens: ApiTokens, fromCookie?: string): Tokens {
  const refreshToken = tokens.refreshToken || fromCookie;
  if (!refreshToken)
    throw new Error("The API did not return a refresh token (includeRefreshToken missing)");
  return { accessToken: tokens.accessToken, refreshToken };
}

/**
 * The API's own refresh cookie (`rt_<portal>`, 6 Dec 2026) from a response's
 * `Set-Cookie` headers. Our server reads it and keeps the token in our own
 * cookie (D1); the browser never receives the API's cookie.
 */
export function refreshCookieOf(headers: Headers, portal: string): string | undefined {
  const prefix = `rt_${portal}=`;
  for (const line of headers.getSetCookie()) {
    if (!line.startsWith(prefix)) continue;
    const value = line.slice(prefix.length).split(";")[0];
    if (value) return decodeURIComponent(value);
  }
  return undefined;
}
