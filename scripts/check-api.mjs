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
{
  // The refresh answer without `refreshToken` in the body, only as the cookie.
  const { refreshTokens } = await import("../src/lib/api/refresh.ts");
  const realFetch = globalThis.fetch;
  const answer = (cookie) => async () =>
    new Response(JSON.stringify({ data: { tokens: { accessToken: "a2", expiresIn: 900 } } }), {
      headers: cookie ? { "set-cookie": `rt_${AUTH_PORTAL}=r2; Path=/` } : {},
    });
  globalThis.fetch = answer(true);
  const kept = await refreshTokens("check-cookie-only");
  globalThis.fetch = answer(false);
  const lost = await refreshTokens("check-none").catch(() => null);
  globalThis.fetch = realFetch;
  check(
    kept.kind === "refreshed" && kept.tokens.refreshToken === "r2",
    "refresh: new token only in the cookie keeps the session",
  );
  check(lost?.kind === "signed-out", "refresh: no new token at all signs out cleanly");
}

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
    personalInfo: {
      firstName: "Ana",
      lastName: "Silva",
      nif: "123456789",
      licenseCategory: "B",
    },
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
      det.personalInfo.licenseCategory === "B" &&
      det.personalInfo.licenseIssueDate === null &&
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

// ── account status (doc 03, plan PA0) ────────────────────────────────────
{
  const R = await import("../src/lib/api/review-types.ts");
  const sa = { id: "me", isSuperAdmin: true };
  const admin = { id: "me", isSuperAdmin: false };
  const t = (role, accountStatus, id = "u1") => ({ id, role, accountStatus });
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const blk = { hasBlock: true };
  check(
    eq(R.statusChangesFor(t("CUSTOMER", "ACTIVE"), admin), ["SUSPENDED", "DEACTIVATED"]),
    "status: active → suspend, deactivate",
  );
  check(
    eq(R.statusChangesFor(t("CUSTOMER", "SUSPENDED"), admin), ["ACTIVE"]),
    "status: suspended → reactivate only (no stacking)",
  );
  check(
    eq(R.statusChangesFor(t("FLEET_MANAGER", "DEACTIVATED"), admin), ["ACTIVE"]),
    "status: deactivated → reactivate",
  );
  check(
    eq(R.statusChangesFor(t("DRIVER", "ACTIVE"), admin, blk), ["DEACTIVATED"]),
    "status: driver active → deactivate (Block is the suspend)",
  );
  check(
    R.statusChangesFor(t("TVDE_OPERATOR", "SUSPENDED"), admin, blk).length === 0,
    "status: blocked operator → Unblock only",
  );
  check(
    eq(R.statusChangesFor(t("TVDE_OPERATOR", "DEACTIVATED"), admin, blk), ["ACTIVE"]),
    "status: deactivated operator → reactivate",
  );
  check(
    R.hasBlockFor("DRIVER") &&
      R.hasBlockFor("TVDE_OPERATOR") &&
      !R.hasBlockFor("CUSTOMER") &&
      !R.hasBlockFor("FLEET_MANAGER"),
    "status: who has Block",
  );
  check(
    R.statusChangesFor(t("DRIVER", "PENDING_VERIFICATION"), sa).length === 0,
    "status: pending → nothing",
  );
  check(
    R.statusChangesFor(t("SUPER_ADMIN", "ACTIVE", "me"), sa).length === 0,
    "status: never own account",
  );
  check(
    R.statusChangesFor(t("ADMIN", "ACTIVE"), admin).length === 0,
    "status: ADMIN can't touch admins",
  );
  check(R.statusChangesFor(t("ADMIN", "ACTIVE"), sa).length === 2, "status: SUPER_ADMIN can");
  check(
    R.statusChangesFor(t("UNKNOWN", "ACTIVE"), sa).length === 0,
    "status: unknown role → nothing",
  );

  check(
    eq(R.statusChangeBody("SUSPENDED", "  Compliance review "), {
      status: "SUSPENDED",
      reason: "Compliance review",
    }),
    "status body: reason trimmed",
  );
  check(
    eq(R.statusChangeBody("ACTIVE", "   "), { status: "ACTIVE" }),
    "status body: empty reason left out",
  );
  check(R.statusChangeBody("PENDING_VERIFICATION") === "badStatus", "status body: pending refused");
  check(
    R.statusChangeBody("DEACTIVATED", "x".repeat(501)) === "reasonTooLong",
    "status body: reason > 500 refused",
  );
  check(
    typeof R.statusChangeBody("DEACTIVATED", "x".repeat(500)) === "object",
    "status body: reason = 500 ok",
  );

  const r = R.statusChangeResultOf({
    id: "u1",
    email: "a@b.pt",
    role: "TVDE_OPERATOR",
    status: "SUSPENDED",
  });
  check(r.accountStatus === "SUSPENDED" && r.role === "TVDE_OPERATOR", "status result read");

  const k = (status, body) => R.statusErrorKind(toServiceError(status, body));
  check(k(403, { code: "AUTH_STEP_UP_REQUIRED" }) === "stepUp", "status error: step-up");
  check(k(403, { code: "RBAC_PERMISSION_DENIED" }) === "denied", "status error: permission");
  check(
    k(403, { code: "FORBIDDEN", message: "You cannot change your own status" }) === "forbidden",
    "status error: self",
  );
  check(
    k(400, { code: "BAD_REQUEST", message: "User is already SUSPENDED." }) === "conflict",
    "status error: same status",
  );
  check(k(404, { code: "NOT_FOUND" }) === "notFound", "status error: not found");
  check(
    k(422, { code: "VALIDATION_ERROR", errorSources: [{ path: "reason", message: "x" }] }) ===
      "invalid",
    "status error: 422",
  );
  check(k(429, {}) === "rateLimited", "status error: rate limit");
  check(k(502, null) === "network", "status error: network");

  // The step-up header goes out only when given.
  const realFetch = globalThis.fetch;
  const sent = [];
  globalThis.fetch = async (_url, init) => {
    sent.push(init.headers);
    return new Response(JSON.stringify({ success: true, data: {} }), { status: 200 });
  };
  try {
    await apiFetch("/x", { method: "PATCH", body: {}, stepUpToken: "su-1" });
    await apiFetch("/x", { method: "PATCH", body: {} });
  } finally {
    globalThis.fetch = realFetch;
  }
  check(sent[0]?.["X-Step-Up-Token"] === "su-1", "step-up header sent when given");
  check(!("X-Step-Up-Token" in (sent[1] ?? {})), "no step-up header otherwise");
}

// ── step-up (module 4 plan MA1) ───────────────────────────────────────────
{
  const S = await import("../src/lib/api/step-up.ts");
  const refused = (code) => ({ details: { apiCode: code, stepUpScope: "SENSITIVE_DATA_ACCESS" } });
  check(
    S.stepUpScopeOf(refused("AUTH_STEP_UP_REQUIRED")) === "SENSITIVE_DATA_ACCESS" &&
      S.stepUpScopeOf(refused("AUTH_STEP_UP_INVALID")) === "SENSITIVE_DATA_ACCESS",
    "step-up: refused → scope to ask for",
  );
  check(
    S.stepUpScopeOf(refused("RBAC_PERMISSION_DENIED")) === null &&
      S.stepUpScopeOf({ details: { apiCode: "AUTH_STEP_UP_REQUIRED", stepUpScope: "NOPE" } }) ===
        null &&
      S.stepUpScopeOf(null) === null,
    "step-up: other errors never ask",
  );
  const scope = S.statusChangeScope;
  check(
    scope("TVDE_OPERATOR", "SUSPENDED") === "ACCOUNT_SECURITY_CHANGE" &&
      scope("CUSTOMER", "DEACTIVATED") === "ACCOUNT_SECURITY_CHANGE" &&
      scope("FLEET_MANAGER", "DEACTIVATED") === "PRIVILEGED_ACCOUNT_DEACTIVATION" &&
      scope("ADMIN", "DEACTIVATED") === "PRIVILEGED_ACCOUNT_DEACTIVATION" &&
      scope("ADMIN", "SUSPENDED") === "ADMIN_PERMISSION_CHANGE",
    "step-up: scope by role and status",
  );
  check(
    new Set(S.STEP_UP_SCOPES.map(S.stepUpCookie)).size === S.STEP_UP_SCOPES.length,
    "step-up: one cookie per scope",
  );
}

// ── certificates (module 4 plan MA2) ──────────────────────────────────────
{
  const R = await import("../src/lib/api/review-types.ts");
  const rec = (o) => R.documentRecordOf({ id: "r", type: "GROUP_2", version: 1, ...o });
  check(
    rec({}).type === "GROUP_2" &&
      rec({ type: "CMTVDE" }).type === "CMTVDE" &&
      rec({ type: "NOPE" }).type === "UNKNOWN",
    "certificates: types read",
  );
  check(
    R.DRIVER_DOCUMENT_TYPES.length === 5 &&
      R.isQualification("CMTVDE") &&
      !R.isQualification("TAX_ID"),
    "certificates: not part of the five",
  );
  const st = (...l) => R.qualificationStateOf(l.map(rec));
  const ok = { status: "VERIFIED", isCurrent: true };
  check(st() === "MISSING" && st({ status: "SUBMITTED" }) === "PENDING", "certificate: new");
  check(
    st(ok) === "VERIFIED" &&
      st({ version: 2, status: "SUBMITTED" }, ok) === "VERIFIED" &&
      st({ version: 2, status: "REJECTED" }, ok) === "VERIFIED",
    "certificate: the one in force wins",
  );
  check(
    st({ ...ok, isExpired: true }) === "EXPIRED" &&
      st({ status: "EXPIRED", isCurrent: true }) === "EXPIRED" &&
      st({ version: 2, status: "SUBMITTED" }, { ...ok, isExpired: true }) === "PENDING" &&
      st({ status: "REJECTED" }) === "REJECTED",
    "certificate: expired, renewal waiting, rejected",
  );
}

// ── assignments (module 7 plan AA1) ──────────────────────────────────────
{
  const A = await import("../src/lib/api/assignment-types.ts");
  const row = (extra = {}) => ({
    id: "s1",
    status: "ACTIVE",
    operatorId: "o1",
    driverProfileId: "p1",
    vehicleId: "v1",
    assignedAt: "2026-12-20T09:00:00Z",
    activatedAt: "2026-12-20T09:01:00Z",
    driver: {
      driverProfileId: "p1",
      userId: "u1",
      firstName: "Ana",
      lastName: "Silva",
      email: "a@x.pt",
    },
    vehicle: { id: "v1", brand: "Renault", model: "Clio", licensePlate: "ZT-02-ST", year: 2023 },
    operator: { id: "o1", userId: "u2", tradingName: null, legalCompanyName: "Urban Lda" },
    isOperationallyValid: true,
    invalidityReasons: [],
    ...extra,
  });
  const a = A.assignmentOf(row());
  check(
    a.driver.userId === "u1" &&
      a.driver.name === "Ana Silva" &&
      a.vehicle.plate === "ZT-02-ST" &&
      a.fleet.name === "Urban Lda" &&
      a.fleet.userId === "u2" &&
      a.assignedAt === "2026-12-20T09:01:00Z",
    "assignments: row with driver, vehicle and fleet",
  );
  const bad = A.assignmentOf(
    row({
      isOperationallyValid: false,
      invalidityReasons: [
        { code: "VEHICLE_SUSPENDED", message: "x" },
        { code: "ASSIGNMENT_SUSPENDED", message: "x" },
      ],
    }),
  );
  const ended = A.assignmentOf(
    row({
      status: "TERMINATED",
      terminatedAt: "2026-12-21T10:00:00Z",
      isOperationallyValid: false,
      invalidityReasons: [{ code: "ASSIGNMENT_TERMINATED" }],
    }),
  );
  const warn = A.assignmentOf(
    row({
      invalidityReasons: [{ code: "OPERATOR_ASSOCIATION_TERMINATION_REQUESTED", message: "x" }],
    }),
  );
  check(
    bad.problems.map((p) => p.code).join() === "VEHICLE_SUSPENDED" &&
      ended.problems.length === 0 &&
      A.sinceOf(ended) === "2026-12-21T10:00:00Z" &&
      warn.problems.length === 0 &&
      warn.warnings.length === 1 &&
      A.assignmentOf(null).id === "" &&
      !A.isAssignmentStatus("PENDING"),
    "assignments: problems only for an active pair, warnings apart, ended date",
  );
  const d = A.assignmentDetailOf({
    assignment: row({
      status: "REPLACED",
      terminatedAt: "2026-12-21T10:00:00Z",
      terminationReason: "Other car",
      terminatedBy: { email: "owner@x.pt" },
      assignedBy: { firstName: "Rui", lastName: "Costa" },
      replacedByAssignment: { id: "s2", assignedAt: "2026-12-21T10:00:00Z" },
      history: [
        {
          id: "h1",
          action: "CREATED",
          actorRole: "TVDE_OPERATOR",
          createdAt: "2026-12-20T09:00:00Z",
        },
        {
          id: "h2",
          action: "REPLACED",
          actorRole: "FLEET_MANAGER",
          reason: "Other car",
          createdAt: "2026-12-21T10:00:00Z",
          actor: { email: "fm@x.pt" },
        },
        { id: "h3", action: "TERMINATED", actorRole: "SYSTEM", createdAt: "2026-12-20T11:00:00Z" },
      ],
    }),
  });
  check(
    d.ending.reason === "Other car" &&
      d.ending.by === "owner@x.pt" &&
      d.assignedBy === "Rui Costa" &&
      d.next.id === "s2" &&
      d.previous === null &&
      d.suspension === null &&
      d.fleet.name === "Urban Lda" &&
      d.history.map((h) => h.id).join() === "h2,h3,h1" &&
      d.history[0].side === "fleet" &&
      d.history[1].side === "system" &&
      A.problemPlace("VEHICLE_SUSPENDED") === "vehicle" &&
      A.problemPlace("OPERATOR_ASSOCIATION_SUSPENDED") === "link" &&
      A.problemPlace("CRIMINAL_RECORD_CHECK_REQUIRED") === "driver" &&
      A.problemPlace("OPERATOR_MISSING") === "other",
    "assignment page: reason, who, chain, history newest first, where problems sit",
  );
}

// ── associations (module 5 plan OA1) ──────────────────────────────────────
{
  const A = await import("../src/lib/api/association-types.ts");
  const row = A.associationOf({
    id: "a1",
    status: "ACTIVE",
    initiatedBy: "OPERATOR",
    driverProfileId: "p1",
    tvdeOperatorId: "o1",
    driver: {
      id: "p1",
      user: { id: "u1", firstName: "Ana", lastName: "S", email: "a@example.com" },
    },
    operator: { id: "o1", userId: "u2", tradingName: null, legalCompanyName: "Urban Lda" },
    operatorOperational: false,
    contract: { status: "SIGNED", reference: "CT-1" },
    updatedAt: "2026-12-20T10:00:00Z",
  });
  check(
    row.driver.name === "Ana S" &&
      row.driver.userId === "u1" &&
      row.fleet.name === "Urban Lda" &&
      row.fleet.userId === "u2" &&
      row.contract.reference === "CT-1" &&
      !row.fleetOperational,
    "association: row, legal name when there is no trading name",
  );
  const bare = A.associationOf({ status: "NEW_ONE", contractStatus: "DRAFT" });
  check(
    bare.status === "NEW_ONE" &&
      bare.contract.status === "DRAFT" &&
      bare.fleetOperational &&
      bare.updatedAt === null,
    "association: a bare row keeps an unknown status and claims nothing",
  );
  const full = A.associationDetailOf({
    association: {
      id: "a1",
      status: "TERMINATED",
      contract: { status: "SIGNED", documentUrl: "javascript:alert(1)", version: 2 },
      termination: {
        requestedByParty: "DRIVER",
        terminatedAt: "2026-12-20T10:00:00Z",
        reason: "x",
      },
      history: [
        {
          id: "h1",
          action: "TERMINATED",
          metadata: { forcedBy: "ADMIN" },
          actor: { email: "a@b.pt" },
        },
        { id: "h2", action: "NOTIFICATION_SENT", metadata: null, actor: null },
      ],
    },
  });
  check(
    full.contract.documentUrl === null &&
      full.contract.version === 2 &&
      full.termination.endedAt !== null &&
      full.history[0].forcedByAdmin &&
      full.history[0].by === "a@b.pt" &&
      !full.history[1].forcedByAdmin &&
      full.history[1].by === "",
    "association: detail, only a web link opens the contract",
  );
  check(
    A.canDecide("suspend", "ACTIVE") &&
      !A.canDecide("suspend", "SUSPENDED") &&
      A.canDecide("terminate", "TERMINATION_REQUESTED") &&
      !A.canDecide("terminate", "PENDING_REVIEW") &&
      !A.canDecide("terminate", "TERMINATED"),
    "association: suspend and end only from the allowed statuses",
  );
  check(
    A.uuidOr("x") === undefined && !!A.uuidOr("8e2d1639-2dee-45e5-a093-377e8d7b31ac"),
    "association: only a real id filters",
  );
}

// ── fleets' team members (module 5 plan OA3) ──────────────────────────────
{
  const T = await import("../src/lib/api/team-types.ts");
  const m = T.teamMemberOf({
    id: "m1",
    status: "ACTIVE",
    permissions: ["DRIVER_VIEW", "DRIVER_VIEW", "NEW_ONE", 5],
    user: { id: "u1", firstName: "Rui", lastName: "Costa", email: "rui@example.com" },
    operator: { id: "8e2d1639-2dee-45e5-a093-377e8d7b31ac", legalCompanyName: "Urban Lda" },
  });
  check(
    m.user.name === "Rui Costa" &&
      m.permissions.join() === "DRIVER_VIEW,NEW_ONE" &&
      m.fleet.name === "Urban Lda" &&
      m.fleet.id !== "" &&
      !T.isMemberPermission("NEW_ONE"),
    "team: row, permissions once each, unknown ones kept",
  );
  const bare = T.teamMemberOf({});
  check(
    bare.permissions.length === 0 && !bare.invitationExpired && bare.fleet.id === "",
    "team: a bare row claims nothing",
  );
  check(
    Object.values(T.MEMBER_PERMISSIONS).flat().length === 22 &&
      T.canDecideMember("suspend", "ACTIVE") &&
      !T.canDecideMember("suspend", "INVITED") &&
      T.canDecideMember("reactivate", "SUSPENDED") &&
      !T.canDecideMember("reactivate", "DEACTIVATED"),
    "team: 22 permissions, decisions only from the allowed statuses",
  );
}

// ── driver eligibility (module 4 plan MA3) ────────────────────────────────
{
  const E = await import("../src/lib/api/eligibility-types.ts");
  const flat = E.driverEligibilityOf({
    driverProfileId: "p1",
    email: "a@example.com",
    status: "TEMPORARILY_BLOCKED",
    eligible: false,
    reasons: [{ code: "DRIVER_MANUALLY_BLOCKED", message: "Blocked" }, { code: "NEW_CODE" }],
    reasonCodes: ["OTHER"],
  });
  check(
    flat.driverProfileId === "p1" &&
      flat.status === "TEMPORARILY_BLOCKED" &&
      flat.reasons.map((r) => r.code).join() === "DRIVER_MANUALLY_BLOCKED,NEW_CODE",
    "eligibility: flat row, reasons first",
  );
  const nested = E.driverEligibilityOf({
    driver: { driverProfileId: "p2", firstName: "Ana", lastName: "S" },
    eligibility: { eligible: true, status: "ELIGIBLE", calculatedAt: "2026-12-19T10:00:00Z" },
  });
  check(
    nested.driverProfileId === "p2" &&
      nested.name === "Ana S" &&
      nested.eligible &&
      nested.calculatedAt !== null,
    "eligibility: nested row",
  );
  check(
    !E.driverEligibilityOf({}).eligible && !E.driverEligibilityOf({ eligible: "true" }).eligible,
    "eligibility: only an explicit true can drive",
  );
  check(
    E.reasonsOf(undefined, ["A_B", "A_B"]).length === 1 &&
      E.humanizeCode("A_NEW_CODE") === "A new code",
    "eligibility: codes only, no doubles, readable",
  );
  const one = E.eligibilityDetailOf({
    driver: { driverProfileId: "p1", email: "a@example.com" },
    eligibility: {
      eligible: false,
      status: "TEMPORARILY_BLOCKED",
      reasons: [{ code: "DRIVER_DOCUMENT_EXPIRED" }],
      reasonCodes: ["DRIVING_LICENCE_EXPIRED"],
      canonicalReasons: [{ code: "DRIVING_LICENCE_EXPIRED" }, { code: "DRIVER_DOCUMENT_EXPIRED" }],
    },
    overrides: [{ id: "o1", kind: "BLOCK", status: "ACTIVE", createdBy: { email: "x@y.z" } }],
    compliance: { criminalRecordStatus: "VALID", imtRegistrationExpiresAt: null },
  });
  check(
    one.reasons.map((r) => r.code).join() === "DRIVING_LICENCE_EXPIRED,DRIVER_DOCUMENT_EXPIRED" &&
      E.exemptionOptions(one).join() === "DRIVER_DOCUMENT_EXPIRED",
    "eligibility detail: the full list (canonicalReasons); exemption choices from every list",
  );
  // The live answer for the test driver (19 Dec 2026): five problems, four of them in both lists.
  const twice = E.eligibilityDetailOf({
    eligibility: {
      eligible: false,
      status: "NOT_ELIGIBLE",
      reasons: [
        { code: "USER_NOT_ACTIVE", message: "User account is not active" },
        { code: "KYC_NOT_APPROVED", message: "Driver KYC verification is not approved" },
        { code: "DRIVER_DOCUMENTS_PENDING", message: "Driver documents are awaiting review" },
        { code: "OPERATOR_ASSOCIATION_MISSING", message: "No active association" },
        { code: "VEHICLE_ASSIGNMENT_MISSING", message: "Driver has no vehicle assigned" },
      ],
      canonicalReasons: [
        "USER_ACCOUNT_INACTIVE",
        "IDENTITY_DOCUMENT_NOT_VERIFIED",
        "DRIVER_OPERATOR_ASSOCIATION_INACTIVE",
        "DRIVER_VEHICLE_ASSIGNMENT_MISSING",
        "DRIVER_ACCOUNT_INACTIVE",
        "REGISTRATION_INCOMPLETE",
        "PERSONAL_INFORMATION_MISSING",
        "GROUP_2_QUALIFICATION_INVALID",
        "CMTVDE_CERTIFICATE_INVALID",
        "IMT_REGISTRATION_INVALID",
        "CRIMINAL_RECORD_CHECK_REQUIRED",
      ].map((code) => ({ code, message: "" })),
    },
  });
  check(
    twice.reasons.length === 11 && twice.reasons.every((r) => E.isKnownReason(r.code)),
    "eligibility detail: live reasons once each, all translated",
  );
  // Module 8 plan EA1: live list row of 21 Dec 2026 under a BLOCK (trimmed).
  const blocked = E.driverEligibilityOf({
    driverProfileId: "p1",
    operatorId: "8e2d1639-2dee-45e5-a093-377e8d7b31ac",
    operatorName: "Md Samin Israk Test Fleet",
    isAvailable: false,
    status: "TEMPORARILY_BLOCKED",
    eligible: false,
    qualified: false,
    canonicalReasons: [
      { code: "PERSONAL_INFORMATION_MISSING", scope: "REGISTRATION", severity: "REVIEW" },
      { code: "DRIVER_VEHICLE_ASSIGNMENT_MISSING", scope: "ASSIGNMENT", severity: "BLOCKING" },
      { code: "COMPLIANCE_RESTRICTION_ACTIVE", scope: "COMPLIANCE", severity: "TEMPORARY" },
    ],
    reasons: [{ code: "VEHICLE_ASSIGNMENT_MISSING" }, { code: "DRIVER_MANUALLY_BLOCKED" }],
    warnings: [],
    appliedOverrides: [
      { id: "o1", kind: "BLOCK", reasonCodes: [], reason: "Hold", expiresAt: null },
    ],
  });
  check(
    blocked.reasons.map((r) => r.severity).join() === "TEMPORARY,BLOCKING,REVIEW" &&
      blocked.qualified === false &&
      blocked.online === false &&
      blocked.fleet.name === "Md Samin Israk Test Fleet" &&
      blocked.applied[0].kind === "BLOCK" &&
      blocked.reasons.every((r) => E.isKnownReason(r.code)) &&
      E.driverEligibilityOf({ reasonCodes: ["X"] }).qualified === null &&
      !E.isEligibilityStatus("SOMETHING_NEW"),
    "eligibility: new verdict read, heaviest reason first, fleet, block applied",
  );
  const sent = E.eligibilityQueryOf({
    status: "NOT_ELIGIBLE",
    reasonCode: "DRIVER_VEHICLE_ASSIGNMENT_MISSING",
    scope: "ASSIGNMENT",
    kycStatus: "APPROVED",
    online: false,
    qualified: true,
    operatorId: "8e2d1639-2dee-45e5-a093-377e8d7b31ac",
    search: " ana ",
  });
  const junk = E.eligibilityQueryOf({
    status: "NOPE",
    reasonCode: "has space",
    scope: "REGISTRATION",
    kycStatus: "PENDING",
    operatorId: "bad",
    search: "a".repeat(200),
  });
  check(
    JSON.stringify(sent) ===
      JSON.stringify({
        status: "NOT_ELIGIBLE",
        reasonCode: "DRIVER_VEHICLE_ASSIGNMENT_MISSING",
        scope: "ASSIGNMENT",
        kycStatus: "APPROVED",
        isAvailable: false,
        qualified: true,
        operatorId: "8e2d1639-2dee-45e5-a093-377e8d7b31ac",
        search: "ana",
      }) &&
      Object.keys(junk).join() === "search" &&
      junk.search.length === 120 &&
      E.CANONICAL_REASONS.length === 23 &&
      E.CANONICAL_REASONS.every((c) => E.isKnownReason(c)),
    "eligibility filters: sent under the server's names; refused values left out",
  );
  // Module 8 plan EA2: live history / audit rows of 21 Dec 2026 (trimmed).
  const step = E.eligibilityHistoryOf({
    id: "h1",
    previousStatus: "NOT_ELIGIBLE",
    status: "ELIGIBILITY_REVIEW",
    eligible: false,
    trigger: "ASSIGNMENT_CHANGE",
    reasons: [{ code: "PERSONAL_INFORMATION_MISSING", scope: "REGISTRATION", severity: "REVIEW" }],
    createdAt: "2026-12-21T10:00:00Z",
  });
  const sys = E.eligibilityAuditOf({
    action: "STATUS_CHANGED",
    actorRole: "SYSTEM",
    actor: null,
    reason: "Eligibility status changed from unknown to NOT_ELIGIBLE",
    metadata: { status: "NOT_ELIGIBLE", previousStatus: "unknown", trigger: "MANUAL_CHECK" },
  });
  const refused = E.eligibilityAuditOf({
    action: "PRE_DISPATCH_REJECTED",
    actorRole: "SYSTEM",
    metadata: { rideId: "r-123" },
  });
  check(
    step.previousStatus === "NOT_ELIGIBLE" &&
      step.trigger === "ASSIGNMENT_CHANGE" &&
      step.reasons[0].severity === "REVIEW" &&
      sys.system &&
      sys.from === "" &&
      sys.to === "NOT_ELIGIBLE" &&
      sys.trigger === "MANUAL_CHECK" &&
      refused.rideId === "r-123" &&
      E.isHistoryTrigger("EXPIRY_SWEEP") &&
      E.DISPATCH_ACTIONS.every((a) => E.isAuditAction(a)),
    "eligibility history/audit: from → to, cause, system, ride",
  );
  check(
    E.recheckNoteProblem("") === null &&
      E.recheckNoteProblem(" ab ") === "short" &&
      E.recheckNoteProblem("abc") === null &&
      E.recheckNoteProblem("a".repeat(2001)) === "long" &&
      E.eligibilityDetailOf({ compliance: { criminalRecordCheckedAt: "2026-12-01T00:00:00Z" } })
        .compliance.criminalRecordCheckedAt !== null,
    "eligibility: recheck note 3–2000; criminal record checked date",
  );
  check(
    E.mergeReasons(
      [{ code: "NEW_A", message: "The car is too old" }],
      [
        { code: "NEW_B", message: "Vehicle not allowed: The car is too old." },
        { code: "NEW_C", message: "Something else" },
      ],
    ).length === 2 &&
      E.mergeReasons([{ code: "X", message: "" }], [{ code: "Y", message: "" }]).length === 2,
    "eligibility: unknown codes repeat only when the sentence does",
  );
  check(
    one.overrides[0].by === "x@y.z" &&
      one.compliance.criminalRecordStatus === "VALID" &&
      one.compliance.imtRegistrationExpiresAt === null,
    "eligibility detail: overrides and compliance",
  );
  const bare = E.eligibilityDetailOf({});
  check(
    !bare.eligible && !bare.overrides.length && bare.compliance.criminalRecordStatus === "",
    "eligibility detail: an empty answer doesn't break",
  );
  check(
    E.eligibilityHistoryOf({ status: "ELIGIBLE" }).eligible === null &&
      E.eligibilityAuditOf({ actor: "73c3d359-1ded-4766-af84-c7a86dc76c7a" }).by === "" &&
      E.eligibilityAuditOf({ actor: { firstName: "Ana" }, action: "RECHECKED" }).by === "Ana",
    "eligibility: history and audit rows, bare ids hidden",
  );
  // Recording compliance (plan MA5).
  const now = Date.parse("2026-12-19T12:00:00Z");
  const was = {
    criminalRecordStatus: "VALID",
    criminalRecordValidUntil: "2027-07-01T22:59:59.999Z",
    imtRegistrationExpiresAt: "2028-01-10T23:59:59.999Z",
  };
  const form = { status: "VALID", until: "2027-07-01", imt: "2028-01-10", note: "" };
  const changed = (x) => JSON.stringify(E.complianceChanges(was, { ...form, ...x }));
  check(
    changed({}) === "{}" && E.complianceProblem({ note: "x" }, now) === "nothing",
    "compliance: no change, nothing to send",
  );
  check(
    changed({ until: "2027-08-01" }) ===
      '{"criminalRecordStatus":"VALID","criminalRecordValidUntil":"2027-08-01"}' &&
      changed({ status: "EXPIRED" }) === '{"criminalRecordStatus":"EXPIRED"}' &&
      changed({ imt: "2029-01-01" }) === '{"imtRegistrationExpiresAt":"2029-01-01"}' &&
      changed({ imt: "" }) === "{}",
    "compliance: only what changed; the date goes with VALID",
  );
  const valid = (until) => ({ criminalRecordStatus: "VALID", criminalRecordValidUntil: until });
  check(
    E.complianceProblem(valid(undefined), now) === "untilMissing" &&
      E.complianceProblem(valid("2027-02-31"), now) === "untilMissing" &&
      E.complianceProblem(valid("2026-12-18"), now) === "untilPast" &&
      E.complianceProblem(valid("2027-01-01"), now) === null &&
      E.complianceProblem({ imtRegistrationExpiresAt: null }, now) === null &&
      E.complianceProblem({ criminalRecordStatus: "HACK" }, now) === "status",
    "compliance: dates and status checked",
  );
  check(
    JSON.stringify(E.complianceBody(valid("2027-07-01"))) ===
      '{"criminalRecordStatus":"VALID","criminalRecordValidUntil":"2027-07-01T22:59:59.999Z"}' &&
      JSON.stringify(
        E.complianceBody({
          criminalRecordStatus: "PENDING",
          criminalRecordValidUntil: "2027-07-01",
          imtRegistrationExpiresAt: null,
        }),
      ) === '{"criminalRecordStatus":"PENDING","imtRegistrationExpiresAt":null}',
    "compliance: body in Lisbon days, no date without VALID, null withdraws",
  );
  // Block, exception (plan MA6).
  check(
    E.exemptionOptions({
      codes: ["OPERATOR_ASSOCIATION_MISSING", "DRIVER_DOCUMENT_EXPIRED", "DRIVING_LICENCE_EXPIRED"],
    }).join() === "DRIVER_DOCUMENT_EXPIRED",
    "override: only exemptible reasons the driver has",
  );
  const exempt = (reasonCodes) =>
    E.overrideBody({ kind: "EXEMPTION", reason: "Renewal sent", reasonCodes });
  check(
    JSON.stringify(
      E.overrideBody({ kind: "BLOCK", reason: " Complaint ", note: " ", reasonCodes: ["X"] }),
    ) === '{"kind":"BLOCK","reason":"Complaint"}' &&
      JSON.stringify(exempt(["DRIVER_DOCUMENT_EXPIRED"])) ===
        '{"kind":"EXEMPTION","reason":"Renewal sent","reasonCodes":["DRIVER_DOCUMENT_EXPIRED"]}',
    "override: bodies",
  );
  check(
    E.overrideBody({ kind: "BLOCK", reason: "no" }) === "reason" &&
      E.overrideBody({ kind: "OTHER", reason: "Long enough" }) === "kind" &&
      exempt([]) === "reasonCodes" &&
      exempt(undefined) === "reasonCodes" &&
      exempt(["DRIVER_DOCUMENT_EXPIRED", "DRIVER_MANUALLY_BLOCKED"]) === "reasonCodes",
    "override: bad input refused",
  );
  // Module 8 plan EA3: reason 3–1000, note 3–2000, optional start and end.
  const noon = Date.parse("2026-12-21T12:00:00Z");
  const dated = E.overrideBody({
    kind: "BLOCK",
    reason: "Hold",
    startsAt: "2099-01-01T09:00:00Z",
    expiresAt: "2099-01-02T09:00:00Z",
  });
  check(
    typeof dated === "object" &&
      dated.startsAt === "2099-01-01T09:00:00.000Z" &&
      dated.expiresAt === "2099-01-02T09:00:00.000Z" &&
      E.overrideBody({ kind: "BLOCK", reason: "abc" }) !== "reason" &&
      E.overrideBody({ kind: "BLOCK", reason: "x".repeat(1001) }) === "reason" &&
      E.overrideBody({ kind: "BLOCK", reason: "Hold", note: "ab" }) === "note" &&
      E.overrideBody({ kind: "BLOCK", reason: "Hold", expiresAt: "2000-01-01T00:00:00Z" }) ===
        "dates" &&
      E.overrideWhenProblem({ startsAt: "2099-01-02T00:00Z", expiresAt: "2099-01-01T00:00Z" }) ===
        "order" &&
      E.overrideWhenProblem({ expiresAt: "2026-12-21T11:00:00Z" }, noon) === "order" &&
      E.overrideWhenProblem({ startsAt: "nope" }) === "startsAt" &&
      E.overrideWhenProblem({}, noon) === null &&
      E.eligibilityOverrideOf({ status: "ACTIVE", effectiveStatus: "EXPIRED", startsAt: "x" })
        .status === "EXPIRED",
    "override: dates, limits, effectiveStatus wins",
  );
}

// ── my account (doc 03, plan PA3) ─────────────────────────────────────────
{
  const R = await import("../src/lib/api/review-types.ts");
  // Live body of GET /profile/me for the super admin (17 Dec 2026).
  const me = R.myProfileOf({
    id: "0c59",
    email: "superadmin@deligo.com",
    phone: "351912345678",
    isEmailVerified: true,
    isPhoneVerified: false,
    firstName: "super",
    lastName: "admin",
    role: "SUPER_ADMIN",
    countryCode: null,
    referralCode: "DLXCQ2EP",
    avatar: null,
    preferredLanguage: "en",
    profile: null,
  });
  check(me.name === "super admin" && me.role === "SUPER_ADMIN", "me: name and role");
  check(me.emailVerified && !me.phoneVerified, "me: verified flags");
  check(me.language === "en", "me: language");
  check(
    R.myProfileOf({ email: "a@b.pt", preferredLanguage: "PT" }).language === "pt",
    "me: uppercase language",
  );
  check(R.myProfileOf({ email: "a@b.pt" }).name === "a@b.pt", "me: no name → e-mail");
  check(
    R.myProfileOf({ email: "a@b.pt", preferredLanguage: "fr" }).language === null,
    "me: unknown language",
  );
}

// ── licence renewals (plan PA4) ───────────────────────────────────────────
{
  const R = await import("../src/lib/api/review-types.ts");
  // Live row of GET /kyc/operators/licence-renewals (17 Dec 2026).
  const r = R.licenceRenewalOf({
    id: "61e5",
    tvdeOperatorId: "8e2d",
    licenceIssuedAt: "2025-01-01T00:00:00.000Z",
    licenceExpiresAt: "2028-12-31T00:00:00.000Z",
    documentUrl: null,
    status: "PENDING",
    submittedById: "73c3",
    submittedAt: "2026-12-17T06:28:24.808Z",
    reviewedById: null,
    reviewedAt: null,
    rejectionReason: null,
    tvdeOperator: {
      userId: "73c3",
      tradingName: "Md Samin Israk Test Fleet",
      imtLicenceNumber: "IMT-ZZ-20261217",
      status: "APPROVED",
      licenceExpiresAt: null,
    },
  });
  check(
    r.status === "PENDING" && r.expiresAt?.startsWith("2028"),
    "renewal: status and asked dates",
  );
  check(
    r.operator.tradingName === "Md Samin Israk Test Fleet" && r.operator.currentExpiresAt === null,
    "renewal: operator today",
  );
  check(
    r.operator.status === "APPROVED" && r.operator.userId === "73c3",
    "renewal: operator status + user",
  );
  check(
    R.licenceRenewalOf({ status: "NEW_THING" }).status === "UNKNOWN",
    "renewal: unknown status",
  );
  const b = R.licenceDecisionBody;
  check(
    JSON.stringify(b("APPROVED", "ignored")) === '{"decision":"APPROVED"}',
    "renewal body: approve sends no reason",
  );
  check(
    b("REJECTED") === "tooShort" && b("REJECTED", "abc") === "tooShort",
    "renewal body: reject needs ≥5",
  );
  check(b("REJECTED", "x".repeat(501)) === "tooLong", "renewal body: reject ≤500");
  check(
    b("REJECTED", "  Wrong certificate  ").rejectionReason === "Wrong certificate",
    "renewal body: reason trimmed",
  );
  check(b("MAYBE") === "badDecision", "renewal body: unknown decision");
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
    v.driver?.userId === "u1" && v.driver?.name === "d@e.pt",
    "vehicles: driver without a name",
  );
  const V = await import("../src/lib/api/vehicle-types.ts");
  const file = (id, x) => ({
    id,
    category: "INSURANCE_CERTIFICATE",
    fileUrl: "vehicle/key.pdf",
    ...x,
  });
  const raw = {
    insuranceDocumentUrl: "vehicle/key.pdf",
    photoUrls: ["https://x/a.png", "key.png"],
    createdBy: { email: "f@e.pt" },
    documents: [
      file("d1", { isCurrent: true, status: "REJECTED" }),
      file("d2", { status: "SUPERSEDED" }),
      file("d3", {
        category: "OTHER",
        label: "Lease",
        isCurrent: true,
        fileUrl: "https://x/old.pdf",
      }),
    ],
    history: [
      {
        action: "DOCUMENT_REJECTED",
        documentId: "d1",
        actorRole: "SUPER_ADMIN",
        actor: { email: "a@b.pt" },
      },
      { action: "SUBMITTED", actorRole: "TVDE_OPERATOR", actor: { email: "f@e.pt" } },
      { action: "EXPIRED", actorRole: "SYSTEM" },
    ],
  };
  const full = V.vehicleDetailOf(raw);
  const groups = V.vehicleDocumentGroups(full.documents);
  check(
    !JSON.stringify(full).includes("key.p") && !JSON.stringify(full).includes("old.pdf"),
    "vehicle detail: storage keys and file links not kept",
  );
  check(
    full.history.map((h) => h.side).join() === "deligo,fleet,system" &&
      full.history[0].document.category === "INSURANCE_CERTIFICATE" &&
      full.createdBy === "f@e.pt" &&
      full.photos.length === 1,
    "vehicle detail: who acted, photos",
  );
  check(
    groups.mandatory.filter((m) => m.document).length === 1 &&
      groups.others[0].label === "Lease" &&
      groups.earlier[0].id === "d2" &&
      V.legacyVehicleFile(raw, "d3") === "https://x/old.pdf" &&
      V.legacyVehicleFile(raw, "d1") === "",
    "vehicle detail: documents by group, older files",
  );
  const W = await import("../src/lib/api/vehicle-review.ts");
  const t0 = Date.parse("2026-12-20T00:00:00.000Z");
  const ended = "2026-12-01T00:00:00.000Z";
  const ok = (category, x) => ({
    id: category,
    category,
    isCurrent: true,
    status: "VERIFIED",
    ...x,
  });
  const review = (documents, x) => V.vehicleDetailOf({ documents, ...x });
  const all = V.VEHICLE_DOCUMENTS.map((c) => ok(c));
  const gaps = W.approvalGaps(
    review(
      [
        ...all.slice(0, 2),
        ok(all[2].category, { expiresAt: ended }),
        ok("OTHER", { status: "REJECTED" }),
      ],
      {
        insuranceExpiryDate: ended,
      },
    ),
    t0,
  );
  check(
    W.approvalGaps(review(all), t0).documents.length === 0 &&
      gaps.documents.join() === "PERIODIC_INSPECTION_CERTIFICATE,TVDE_REGISTRATION_EVIDENCE" &&
      gaps.dates.join() === "insurance",
    "vehicle review: what is left before approving",
  );
  const choices = (x) => W.documentDecisions(review([ok("OTHER", x)]).documents[0], t0).join();
  check(
    choices({}) === "RESUBMISSION_REQUIRED,REJECTED" &&
      choices({ status: "SUBMITTED" }) === "VERIFIED,RESUBMISSION_REQUIRED,REJECTED" &&
      choices({ status: "SUBMITTED", expiresAt: ended }) === "RESUBMISSION_REQUIRED,REJECTED",
    "vehicle review: choices per document",
  );
  check(
    JSON.stringify(W.documentReviewBody("VERIFIED", "x")) === '{"status":"VERIFIED"}' &&
      W.documentReviewBody("REJECTED", "abc") === "tooShort" &&
      W.documentReviewBody("SUPERSEDED") === "badDecision" &&
      W.vehicleReviewBody("REJECTED", " a reason ").reason === "a reason" &&
      W.vehicleReviewBody("SUSPENDED") === "badDecision",
    "vehicle review: bodies",
  );
  const no = (code, errorSources) =>
    W.vehicleRefusal(toServiceError(400, { code, message: "x", errorSources }));
  check(
    no("VEHICLE_NOT_COMPLIANT", [{ path: "unverifiedDocuments", message: "insurance certificate" }])
      .list.length === 1 &&
      W.documentCategoryOf("insurance certificate") === "INSURANCE_CERTIFICATE" &&
      no("VEHICLE_INVALID_STATE", [{ path: "", message: "x" }]).list.length === 0 &&
      no("VALIDATION_ERROR", []) === null,
    "vehicle review: the server's refusals",
  );
  const acts = (status) => W.statusActionsFor({ status }).join();
  check(
    acts("DRAFT") === "" &&
      acts("REJECTED") === "" &&
      acts("PENDING_REVIEW") === "deactivate" &&
      acts("APPROVED") === "deactivate,suspend" &&
      acts("SUSPENDED") === "deactivate,reinstate" &&
      acts("DEACTIVATED") === "reactivate",
    "vehicle status: actions by status",
  );
  check(
    JSON.stringify(W.statusActionBody("reinstate", " ")) === "{}" &&
      W.statusActionBody("reinstate", "abc") === "tooShort" &&
      W.statusActionBody("reactivate", "all good").note === "all good" &&
      W.statusActionBody("suspend", "") === "tooShort" &&
      W.statusActionBody("suspend", "a reason").reason === "a reason" &&
      W.statusActionBody("delete", "a reason") === "badDecision",
    "vehicle status: reason or note",
  );
  check(
    R.vehicleOf({ approvalStatus: "NEW_THING" }).status === "UNKNOWN" &&
      R.vehicleOf({}).year === null,
    "vehicles: unknown status, no year",
  );
  const w = R.vehicleOf({
    status: "EXPIRED",
    approvalStatus: "APPROVED",
    tvdeOperatorId: "o1",
    operator: { id: "o1", userId: "u9", tradingName: "", legalCompanyName: "Frota Lda" },
    activeAssignment: { driverProfile: { id: "dp2", user: { id: "u2", firstName: "Ana" } } },
    insuranceExpiryDate: "2026-12-01T00:00:00.000Z",
    registrationExpiryDate: "2030-01-01T00:00:00.000Z",
  });
  const now = Date.parse("2026-12-20T00:00:00.000Z");
  const end = (until) => R.nextVehicleEnd({ ...w.until, ...until }, now);
  check(
    w.status === "EXPIRED" && w.fleet.name === "Frota Lda" && w.driver.userId === "u2",
    "vehicles: expired, fleet, assigned driver",
  );
  check(
    end().what === "insurance" &&
      end().state === "ended" &&
      end({ insurance: "2027-01-05T00:00:00.000Z" }).state === "soon" &&
      end({ insurance: null }).state === "ok" &&
      end({ insurance: null, registration: null }) === null,
    "vehicles: the date that ends first",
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
