/**
 * Reads a JWT's `exp` without verifying it — only to know when to refresh and
 * how long to keep a cookie. The API verifies every token itself.
 */
export function jwtExpiry(token: string | undefined | null): number | null {
  if (!token) return null;
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const exp = (JSON.parse(json) as { exp?: unknown }).exp;
    return typeof exp === "number" ? exp : null;
  } catch {
    return null;
  }
}

/** Seconds until `token` expires (negative when it already has), or null when unreadable. */
export function secondsLeft(token: string | undefined | null, now = Date.now()): number | null {
  const exp = jwtExpiry(token);
  return exp === null ? null : exp - Math.floor(now / 1000);
}
