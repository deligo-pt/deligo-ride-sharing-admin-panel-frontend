// A0 check (api_plan.md §C): the API helpers offline, then safe live calls.
// The live part never signs in, so it costs no login quota; it does count
// against the per-IP limit (one call per route). `--offline` skips it.
//   pnpm check:api [--offline]
import "./lib/ts-loader.mjs";

const { toServiceError } = await import("../src/lib/api/errors.ts");
const { jwtExpiry, secondsLeft } = await import("../src/lib/api/jwt.ts");
const { tokenCookies, clearedTokenCookies, fromApiTokens } =
  await import("../src/lib/api/tokens.ts");
const { actionError, unwrap } = await import("../src/lib/api/action-result.ts");
const { apiFetch } = await import("../src/lib/api/client.ts");
const { ACCESS_COOKIE, REFRESH_COOKIE, API_BASE_URL, AUTH_PORTAL } =
  await import("../src/lib/api/config.ts");
const { refreshCookieOf } = await import("../src/lib/api/tokens.ts");

let passed = 0;
const failures = [];
const check = (ok, name) => (ok ? passed++ : failures.push(name));

// ── errors.ts ───────────────────────────────────────────────────────────
const v = toServiceError(422, {
  message: "Validation failed",
  errorSources: [
    {
      path: "contactNumber",
      message: "Contact number must be a valid Portuguese (+351) phone number",
    },
  ],
});
check(
  v.code === "VALIDATION" && v.field === "contactNumber" && v.message.startsWith("Contact number"),
  "422 → VALIDATION with field + message",
);
const r = toServiceError(429, { message: "Too many" }, "120");
check(
  r.code === "RATE_LIMITED" && r.details.retryAfter === 120,
  "429 → RATE_LIMITED with Retry-After",
);
check(
  toServiceError(429, null, null).details.retryAfter === 900,
  "429 without Retry-After → 15 min",
);
const f = toServiceError(403, {
  message: "This account is not authorized to sign in to this app.",
});
check(f.code === "FORBIDDEN" && f.message.includes("not authorized"), "403 keeps the API message");
check(toServiceError(401, {}).code === "UNAUTHORIZED", "401 → UNAUTHORIZED");
check(toServiceError(409, {}).code === "CONFLICT", "409 → CONFLICT");
check(
  toServiceError(400, { message: "Invalid verification code" }).code === "VALIDATION",
  "400 → VALIDATION",
);
check(toServiceError(503, null).code === "NETWORK", "5xx → NETWORK");

// ── jwt.ts / tokens.ts ──────────────────────────────────────────────────
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const fake = (exp) => `${b64({ alg: "HS256" })}.${b64({ sub: "x", exp })}.sig`;
check(jwtExpiry(fake(now + 900)) === now + 900, "jwtExpiry reads exp");
check(jwtExpiry("garbage") === null && jwtExpiry(undefined) === null, "jwtExpiry tolerates junk");
check(Math.abs(secondsLeft(fake(now + 30)) - 30) <= 1, "secondsLeft");
const writes = tokenCookies({ accessToken: fake(now + 900), refreshToken: fake(now + 30 * 86400) });
check(writes[0].name === ACCESS_COOKIE && writes[1].name === REFRESH_COOKIE, "token cookie names");
check(
  writes.every((w) => w.options.httpOnly && w.options.path === "/"),
  "token cookies are httpOnly",
);
check(
  Math.abs(writes[1].options.maxAge - 30 * 86400) <= 2,
  "refresh cookie lasts as long as the token (remember me)",
);
check(
  clearedTokenCookies().every((w) => w.options.maxAge === 0 && w.value === ""),
  "clear writes",
);
let threw = false;
try {
  fromApiTokens({ accessToken: "a", expiresIn: 900 });
} catch {
  threw = true;
}
check(threw, "fromApiTokens refuses a pair without refreshToken");
check(
  fromApiTokens({ accessToken: "a", expiresIn: 900 }, "rt").refreshToken === "rt",
  "fromApiTokens falls back to the API's refresh cookie",
);
const setCookie = new Headers();
setCookie.append("set-cookie", "refreshToken=; Path=/api/v1/auth; Max-Age=0");
setCookie.append("set-cookie", "rt_operator=abc.def; Max-Age=86400; Path=/api/v1/auth; HttpOnly");
check(refreshCookieOf(setCookie, "operator") === "abc.def", "refreshCookieOf reads rt_<portal>");
check(refreshCookieOf(setCookie, "admin") === undefined, "refreshCookieOf ignores other portals");

// ── action-result.ts ────────────────────────────────────────────────────
const round = actionError(r);
try {
  unwrap(round);
  failures.push("unwrap should throw");
} catch (e) {
  check(
    e.code === "RATE_LIMITED" && e.details.retryAfter === 120,
    "action error survives the round trip",
  );
}
check(unwrap({ ok: true, data: 5 }) === 5, "unwrap ok");

// ── live (no sign-in) ───────────────────────────────────────────────────
if (!process.argv.includes("--offline")) {
  // Shapes of 6 Dec 2026: one login with X-Auth-Portal (admin), refresh,
  // accept invitation. Unknown e-mails only: nothing is created or signed in.
  async function expect(name, path, body, code, extra = {}) {
    try {
      await apiFetch(path, { body, ...extra });
      failures.push(`${name}: succeeded, expected ${code}`);
    } catch (e) {
      check(e?.code === code, `${name}: got ${e?.code} (${e?.message}), expected ${code}`);
    }
  }
  const portal = { portal: AUTH_PORTAL };
  await expect(
    "login without the portal header",
    "/auth/login",
    { email: "check.api@example.com", password: "Xx1!xxxx" },
    "VALIDATION",
  );
  await expect(
    "login without password",
    "/auth/login",
    { email: "check.api@example.com" },
    "VALIDATION",
    portal,
  );
  await expect(
    "login, unknown account",
    "/auth/login",
    { email: "check.api@example.invalid", password: "Wr0ng!Passw0rd-x" },
    "UNAUTHORIZED",
    portal,
  );
  await expect(
    "accept invitation with a bad token",
    "/auth/admin/set-password",
    { token: "not-a-real-invite-token", password: "Valid-Passw0rd!" },
    "VALIDATION",
  );
  await expect("refresh without a token", "/auth/refresh", {}, "UNAUTHORIZED", portal);
  console.log(`live API: ${API_BASE_URL}`);
}

if (failures.length) {
  console.error(`✗ ${failures.length} failed, ${passed} passed`);
  for (const f of failures) console.error("  - " + f);
  process.exit(1);
}
console.log(`✓ check:api — ${passed} checks passed`);
