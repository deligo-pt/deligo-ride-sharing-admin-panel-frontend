# DeliGo Ride Sharing Admin — prototype

A clickable **frontend-only prototype** of the DeliGo Ride Sharing Admin Panel, built to review the
product before the backend exists. Every module and action in the requirements works against
realistic **sample data inside the app** — there is no backend, no API key and no environment
variable.

- Requirements: `../DeliGo Ride Sharing Admin Panel.md`
- Build plan and progress: `../ride_plan.md`

## Run locally

Requires Node.js 20.9+ (22 recommended, see `.nvmrc`) and pnpm (version pinned in `package.json`;
`corepack enable` sets it up).

```bash
pnpm install
pnpm dev          # http://localhost:3000
```

| Script           | What it does                                   |
| ---------------- | ---------------------------------------------- |
| `pnpm dev`       | Development server                             |
| `pnpm build`     | Production build (exactly what Vercel runs)    |
| `pnpm start`     | Serve the production build                     |
| `pnpm typecheck` | TypeScript, no emit                            |
| `pnpm lint`      | ESLint                                         |
| `pnpm format`    | Prettier                                       |
| `pnpm check:api` | API helpers + safe live API calls (no sign-in) |

## Real sign-in (API)

Sign-in uses the real ride-sharing API (`../ride_sharing/api_plan.md`,
contract `../Auth.md`). Every other screen still shows sample data.

- The browser never talks to the API and never sees a token: our Next.js server (proxy, server
  actions) calls it and keeps the tokens in httpOnly cookies (`ride-admin-at`, `ride-admin-rt`).
  The proxy refreshes the access token before it runs out. Code: `src/lib/api/`.
- Optional settings (see `.env.example`): `RIDE_API_URL` (default the live API) and
  `NEXT_PUBLIC_AUTH_SOURCE` — `api` (default) or `demo` for the sample accounts below.

What's real: login (no 2-step code — the API has none), sign-out, idle sign-out, inviting an admin
(Admin users page) and the invitation link's `/set-password` page. Hidden until the API has them:
forgot / reset password. "Sample data" badge on every page.

**Switching mode.** `NEXT_PUBLIC_AUTH_SOURCE` is read at build time: set it, then `pnpm build` (or restart
`pnpm dev`). In `demo` mode nothing calls the API and the prototype behaves as before.

**Testing sign-in.** `pnpm check:api` (offline checks + a few live, no login). End-to-end:
`pnpm build`, then `pnpm test:e2e` — it starts its own servers:

- `stub-api` project: `e2e/stub-api.mjs` plays the API being down, slow (the panel gives up after
  15 s), rate limited, or failing to refresh, plus two tabs signing out. No account needed.
- `real-api` project: one real login against the live API — `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the environment
  (never in a file); skipped without them. The API allows 10 logins per account and 20 per IP per
  15 minutes, so don't loop it.

**Known limits** (open questions in `api_plan.md` §F): login doesn't return the super-admin label (`adminProfile.accessLabel`), so every real admin is
shown as Super Admin for now — the API still enforces the real rights (Q1); the invitation link goes
to the backend's `ADMIN_FRONTEND_URL` (Q5); logins count against the server's IP (Q8).

## Demo access

The login page lists one demo account per role (plus a disabled and an invited account to show
the error messages). Click one to fill the form — **any password works**, and accounts with two-step
verification ask for the code **`123456`**. "Forgot password?" shows the reset link on screen
instead of e-mailing it.

Sessions end after 30 minutes without activity; the switch under the demo accounts shortens that
to 1 minute to show the "session expired" flow. "Preview as role" in the account menu (top right)
shows how each role sees the panel.

## Deploy on Vercel

1. Push this folder to a GitHub repository.
2. In Vercel: **Add New → Project → Import** the repository.
3. Framework preset: **Next.js** (auto-detected). Root directory: the folder containing this
   `package.json`. Leave build/install commands and environment variables empty.
4. **Deploy.**

No `vercel.json` or environment variables are needed. pnpm install-script decisions are recorded
in `pnpm-workspace.yaml`, so the install does not stop on Vercel.

## Tech

Next.js 16 (App Router) · React 19 · TypeScript 5.9 (strict) · Tailwind CSS 4 · shadcn/ui (Radix) ·
TanStack Query/Table/Virtual · nuqs · next-intl (PT/EN) · React Hook Form + Zod · Recharts ·
MapLibre · Faker (pt_PT). Exact versions and conventions: `../ride_plan.md` §B–§G.
