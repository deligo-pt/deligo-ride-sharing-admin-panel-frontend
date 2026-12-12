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

// ── review-types.ts (admin_plan.md R0) ──────────────────────────────────
// Sample bodies from "Admin and Super Admin Panel: Reviewing Registrations".
{
  const R = await import("../src/lib/api/review-types.ts");
  const { errorIssues } = await import("../src/lib/api/errors.ts");

  const sum = R.registrationSummaryOf({
    id: "r1",
    method: "SELF",
    status: "SUBMITTED",
    submittedAt: "2026-12-10T09:00:00.000Z",
    completedAt: null,
    createdAt: "c",
    updatedAt: "u",
    driverProfileId: "d1",
    driver: {
      userId: "u1",
      firstName: "Ana",
      lastName: "Silva",
      email: "ana@example.com",
      phone: null,
      kycStatus: "UNDER_REVIEW",
    },
  });
  check(
    sum.driver.name === "Ana Silva" && sum.driver.phone === "" && sum.completedAt === null,
    "registration summary",
  );
  check(
    R.registrationSummaryOf({ driver: { email: "x@y.z" } }).driver.name === "x@y.z",
    "no name → e-mail",
  );
  check(
    R.registrationSummaryOf({ status: "WEIRD" }).status === "UNKNOWN",
    "unknown status → UNKNOWN",
  );

  const det = R.registrationDetailOf({
    registration: { id: "r1", method: "SELF", status: "SUBMITTED" },
    identityLocked: false,
    kycStatus: "UNDER_REVIEW",
    accountStatus: "PENDING_VERIFICATION",
    legacyDocumentStatus: null,
    personalInfo: { firstName: "Ana", lastName: "Silva", nif: "123456789" },
    address: { city: "Lisboa" },
    checklist: { personalInfoComplete: true, missingItems: [] },
    documents: [
      { type: "DRIVING_LICENCE", state: "VERIFIED" },
      { type: "IDENTITY_DOCUMENT", state: "PENDING" },
    ],
    driverProfileId: "d1",
    userId: "u1",
    completion: {
      ready: false,
      missingItems: [
        {
          path: "documents.IDENTITY_DOCUMENT",
          message: "IDENTITY_DOCUMENT is still awaiting verification",
        },
      ],
    },
  });
  check(
    det.documents.length === 5 &&
      det.documents[0].state === "VERIFIED" &&
      det.documents[2].state === "MISSING",
    "detail: five documents in order, gaps MISSING",
  );
  check(
    det.completion.ready === false &&
      det.completion.missingItems[0].path === "documents.IDENTITY_DOCUMENT",
    "detail: completion reasons",
  );
  check(
    det.registration.status === "SUBMITTED" &&
      det.personalInfo.name === "Ana Silva" &&
      det.address.city === "Lisboa",
    "detail: fields",
  );
  check(R.registrationDetailOf(null).documents.length === 5, "detail tolerates junk");

  const rec = R.documentRecordOf(
    {
      id: "rec1",
      type: "DRIVING_LICENCE",
      version: 1,
      status: "SUBMITTED",
      isCurrent: false,
      files: [
        {
          id: "f1",
          role: "FRONT",
          mimeType: "image/jpeg",
          sizeBytes: 48213,
          storage: "PRIVATE",
          legacyUrl: null,
        },
        { id: "f2", role: "BACK", storage: "LEGACY", legacyUrl: "https://old.example/x.jpg" },
      ],
      reconciliationRequired: false,
    },
    { driverProfileId: "d1", userId: "u1" },
  );
  check(
    rec.driverProfileId === "d1" &&
      rec.files[0].storage === "PRIVATE" &&
      rec.files[1].storage === "LEGACY",
    "record + file storage",
  );
  check(
    R.isAwaitingReview(rec) && !R.isAwaitingReview({ ...rec, reconciliationRequired: true }),
    "awaiting review rule",
  );
  check(
    R.documentRecordOf({ files: [{ id: "f9" }] }).files[0].storage === "PRIVATE",
    "queue files without storage are private",
  );
  check(
    R.privateFileIdOf("private-document:f1") === "f1" && R.privateFileIdOf("https://x/y") === null,
    "private-document: prefix",
  );

  const op = R.operatorApplicantOf({
    id: "u4",
    email: "op@example.com",
    firstName: null,
    status: "PENDING_VERIFICATION",
    tvdeOperatorProfile: {
      tradingName: "Deligo Urban",
      legalCompanyName: "Deligo Urban Lda",
      nif: "509876544",
      imtLicenceNumber: "IMT-12345",
      status: "SUBMITTED",
      licenceExpiresAt: null,
      documents: [
        {
          type: "IMT_LICENCE_CERTIFICATE",
          fileUrl: "https://s/a.pdf",
          version: 2,
          status: "PENDING",
        },
        {
          type: "IMT_LICENCE_CERTIFICATE",
          fileUrl: "https://s/old.pdf",
          version: 1,
          isCurrent: false,
        },
      ],
    },
  });
  check(
    op.userId === "u4" &&
      op.name === "op@example.com" &&
      op.company.status === "SUBMITTED" &&
      op.documents.length === 1,
    "operator applicant",
  );

  const lic = R.licenceExpiryResultOf({
    operator: { licenceExpiresAt: "2030-06-30T00:00:00.000Z" },
    previousLicenceExpiresAt: null,
    warning: "Past date",
  });
  check(
    lic.licenceExpiresAt.startsWith("2030") && lic.warning === "Past date",
    "licence expiry result",
  );
  check(
    R.kycDecisionOf({ profile: { kycStatus: "APPROVED", user: { status: "ACTIVE" } } })
      .accountStatus === "ACTIVE",
    "kyc decision",
  );
  check(
    R.blockResultOf({ status: "SUSPENDED", note: null }).accountStatus === "SUSPENDED",
    "block result",
  );
  check(
    R.outcomeOf({ outcome: "UNCHANGED" }) === "UNCHANGED" && R.outcomeOf({}) === "APPLIED",
    "outcome",
  );

  check(
    R.reasonProblem("abcd") === "tooShort" &&
      R.reasonProblem("  abcde ") === null &&
      R.reasonProblem("x".repeat(501)) === "tooLong",
    "reason 5–500",
  );
  check(
    R.isoDateOf("2030-06-30") === "2030-06-30T00:00:00.000Z" &&
      R.isoDateOf("2030-02-31") === null &&
      R.isoDateOf("30/06/2030") === null,
    "date → ISO",
  );

  const p = R.pagedOf([1, 2], { page: 2, limit: 2, total: 7, totalPage: 4 });
  check(
    p.page === 2 && p.total === 7 && p.totalPages === 4,
    "paged from meta (totalPage fallback)",
  );
  check(R.pagedOf([], null).totalPages === 1, "paged without meta");

  const inc = toServiceError(422, {
    code: "REGISTRATION_INCOMPLETE",
    message: "Registration incomplete",
    errorSources: [
      { path: "documents.TAX_ID", message: "TAX_ID missing" },
      { path: "address.city", message: "City missing" },
    ],
  });
  check(
    errorIssues(inc).length === 2 && inc.details.apiCode === "REGISTRATION_INCOMPLETE",
    "422 keeps every reason",
  );
  check(errorIssues(toServiceError(409, { message: "x" })).length === 0, "no reasons → []");
}

// ── users (admin_plan.md R10) ─────────────────────────────────────────────
{
  const R = await import("../src/lib/api/review-types.ts");
  const u = R.platformUserOf({
    id: "u1",
    email: "a@b.pt",
    phone: null,
    firstName: "Ana",
    lastName: "Sá",
    role: "DRIVER",
    status: "ACTIVE",
    fcmToken: "secret-push-token",
    driverProfile: {
      id: "dp1",
      licenseNumber: null,
      kycStatus: "APPROVED",
      isAvailable: true,
      averageRating: 5,
      totalRides: 0,
      vehicle: {
        brand: "Toyota",
        model: "Corolla",
        licensePlate: "AA-00-AA",
        vehicleType: "Sedan",
        vehicleClass: "ECONOMY",
        approvalStatus: "APPROVED",
      },
    },
  });
  check(!JSON.stringify(u).includes("secret-push-token"), "users: fcmToken never kept");
  check(
    u.name === "Ana Sá" && u.accountStatus === "ACTIVE" && u.driver?.kycStatus === "APPROVED",
    "users: name, status, KYC",
  );
  check(
    u.driver?.rating === null &&
      u.driver?.online === true &&
      u.driver?.vehicle?.plate === "AA-00-AA",
    "users: no rating before rides, online, plate",
  );
  const c = R.platformUserOf({ id: "c1", email: "c@d.pt", role: "CUSTOMER", status: "WEIRD" });
  const cu = R.platformUserOf({
    id: "c2",
    email: "e@f.pt",
    role: "CUSTOMER",
    status: "ACTIVE",
    customerProfile: { id: "cp1", averageRating: 5, totalRides: 0, homeAddress: "Rua A, Lisboa" },
  });
  check(
    cu.customer?.rating === null &&
      cu.customer?.homeAddress === "Rua A, Lisboa" &&
      cu.driver === null,
    "users: customer profile, no rating before rides",
  );
  check(
    c.driver === null && c.accountStatus === "UNKNOWN" && c.name === "c@d.pt",
    "users: customer, unknown status, e-mail as name",
  );
  check(
    R.platformUserOf({ id: "p", email: "", phone: "+351920000000", role: "CUSTOMER" }).name ===
      "+351920000000",
    "users: phone-only account named by phone",
  );
}

// ── vehicles (admin_plan.md R14) ──────────────────────────────────────────
{
  const R = await import("../src/lib/api/review-types.ts");
  const v = R.vehicleOf({
    id: "v1",
    licensePlate: "AA-00-AA",
    brand: "Toyota",
    model: "Corolla",
    year: 2022,
    capacity: 4,
    approvalStatus: "PENDING_REVIEW",
    insuranceDocumentUrl: "https://files/secret.pdf",
    photoUrls: ["a", "b"],
    driverProfile: {
      id: "dp1",
      user: { id: "u1", firstName: null, lastName: null, email: "d@e.pt" },
    },
  });
  check(
    v.plate === "AA-00-AA" && v.status === "PENDING_REVIEW" && v.year === 2022,
    "vehicles: plate, status, year",
  );
  check(
    v.hasInsuranceDocument && !JSON.stringify(v).includes("secret.pdf"),
    "vehicles: document link not kept",
  );
  check(
    v.driver?.userId === "u1" && v.driver?.name === "d@e.pt" && v.photoCount === 2,
    "vehicles: driver, photos",
  );
  check(
    R.vehicleOf({ approvalStatus: "NEW_THING" }).status === "UNKNOWN" &&
      R.vehicleOf({}).year === null,
    "vehicles: unknown status, no year",
  );
}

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
