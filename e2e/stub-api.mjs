// A stand-in for the ride API (api_plan.md A5), for the failure cases the
// live API can't be asked for: down, slow, rate limited, refresh failing.
// The login e-mail picks the behaviour:
//   ok@…      → signed in (FLEET_MANAGER or ADMIN, by the X-Auth-Portal header)
//   limited@… → 429 with Retry-After: 300
//   slow@…    → no answer for 20 s (the panel gives up after 15 s)
//   down@…    → connection dropped
//   anything else → 401
// `POST /__stub/refresh-down` / `refresh-up` makes /auth/refresh drop the connection.
// Routes as of 6 Dec 2026: `/auth/login` + `X-Auth-Portal`, `/auth/refresh`
// (old names kept so either version of the panels can run against it).
import { createServer } from "node:http";

const PORT = Number(process.env.STUB_PORT ?? 3299);
let refreshDown = false;

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = (seconds, extra = {}) =>
  `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ exp: Math.floor(Date.now() / 1000) + seconds, jti: Math.random().toString(36).slice(2), ...extra })}.stub`;
const tokens = () => ({ accessToken: jwt(900), refreshToken: jwt(86400), expiresIn: 900 });

function send(res, status, body, headers = {}) {
  res.writeHead(status, { "content-type": "application/json", ...headers });
  res.end(JSON.stringify({ success: status < 400, statusCode: status, ...body }));
}

async function readJson(req) {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  try {
    return JSON.parse(raw || "{}");
  } catch {
    return {};
  }
}

createServer(async (req, res) => {
  const path = (req.url ?? "").split("?")[0];
  const body = req.method === "POST" ? await readJson(req) : {};

  if (path === "/__stub/refresh-down") return ((refreshDown = true), send(res, 200, {}));
  if (path === "/__stub/refresh-up") return ((refreshDown = false), send(res, 200, {}));

  const legacy = path.match(/^\/api\/v1\/auth\/(fleet|admin)\/login$/);
  const portal = req.headers["x-auth-portal"];
  const login =
    legacy ??
    (path === "/api/v1/auth/login" ? [null, portal === "admin" ? "admin" : "fleet"] : null);
  if (path === "/api/v1/auth/login" && !portal)
    return send(res, 400, {
      message: "The X-Auth-Portal header is required",
      code: "AUTH_PORTAL_REQUIRED",
    });
  if (login) {
    const email = String(body.email ?? "");
    if (email.startsWith("down@")) return req.socket.destroy();
    if (email.startsWith("slow@"))
      return void setTimeout(() => send(res, 401, { message: "late" }), 20_000);
    if (email.startsWith("limited@"))
      return send(
        res,
        429,
        { message: "Too many requests, please try again later.", code: "RATE_LIMIT_EXCEEDED" },
        { "retry-after": "300" },
      );
    if (email.startsWith("ok@"))
      return send(res, 200, {
        message: "Logged in successfully",
        data: {
          user: {
            id: "usr_stub_1",
            email,
            phone: null,
            firstName: "Stub",
            lastName: login[1] === "admin" ? "Admin" : "Fleet",
            role: login[1] === "admin" ? "ADMIN" : "FLEET_MANAGER",
            status: "ACTIVE",
          },
          tokens: tokens(),
        },
      });
    return send(res, 401, { message: "Invalid credentials" });
  }
  if (path === "/api/v1/auth/refresh-token" || path === "/api/v1/auth/refresh") {
    if (refreshDown) return req.socket.destroy();
    return send(res, 200, { message: "Token refreshed", data: { tokens: tokens() } });
  }
  if (path === "/api/v1/auth/logout") return send(res, 200, { message: "Logged out" });
  if (path === "/api/v1/operator/onboarding/status")
    return send(res, 200, {
      data: {
        operator: {
          tradingName: "Stub Fleet",
          legalCompanyName: "Stub Fleet Lda.",
          status: "APPROVED",
          rejectionReason: null,
          suspensionReason: null,
          submittedAt: "2026-11-01T10:00:00.000Z",
          reviewedAt: "2026-11-02T10:00:00.000Z",
          updatedAt: "2026-11-02T10:00:00.000Z",
        },
        completedSteps: {
          business: true,
          location: true,
          bank: true,
          documents: true,
          submitted: true,
        },
      },
    });
  if (path === "/api/v1/fleet/onboarding/status")
    return send(res, 200, {
      data: {
        profile: {
          businessName: "Stub Fleet",
          legalBusinessName: "Stub Fleet Lda.",
          verificationStatus: "APPROVED",
          rejectionReason: null,
          submittedAt: "2026-11-01T10:00:00.000Z",
          reviewedAt: "2026-11-02T10:00:00.000Z",
          updatedAt: "2026-11-02T10:00:00.000Z",
        },
        completedSteps: {
          business: true,
          location: true,
          bank: true,
          documents: true,
          submitted: true,
        },
      },
    });
  // One fleet manager (TVDE operator) waiting for review: the review page's e2e (design_plan.md X6b).
  if (path === "/api/v1/kyc/pending")
    return send(res, 200, {
      data: {
        items: [
          {
            id: "usr_stub_operator",
            email: "operator@example.com",
            firstName: "Rita",
            lastName: "Sample",
            phone: "+351912345678",
            status: "PENDING_VERIFICATION",
            createdAt: "2026-12-01T10:00:00.000Z",
            tvdeOperatorProfile: {
              tradingName: "Sample Fleet",
              legalCompanyName: "Sample Fleet Lda.",
              nif: "509999999",
              imtLicenceNumber: "IMT-12345",
              licenceExpiresAt: null,
              contactEmail: "fleet@example.com",
              contactPhone: "+351213456789",
              status: "SUBMITTED",
              submittedAt: "2026-12-02T10:00:00.000Z",
              photoUrl: null,
              documents: [
                {
                  type: "COMPANY_REGISTRATION_CERTIFICATE",
                  fileUrl:
                    "data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22320%22 height=%22200%22><rect width=%22320%22 height=%22200%22 fill=%22%23fde7ef%22/><text x=%2216%22 y=%22110%22 font-size=%2224%22 fill=%22%23dc3173%22>Sample document</text></svg>",
                  version: 1,
                  status: "PENDING",
                  isCurrent: true,
                },
                {
                  type: "IMT_LICENCE_CERTIFICATE",
                  fileUrl: "https://example.com/licence.pdf",
                  version: 1,
                  status: "PENDING",
                  isCurrent: true,
                },
              ],
            },
          },
        ],
      },
      meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
    });
  send(res, 404, { message: "Not found (stub)" });
}).listen(PORT, "127.0.0.1", () => console.log(`stub API on http://127.0.0.1:${PORT}`));
