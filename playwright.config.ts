import { defineConfig, devices } from "@playwright/test";

/**
 * Sign-in end-to-end tests (api_plan.md A5). Run `pnpm build` first, then
 * `pnpm test:e2e`. Two projects, each with its own `next start`:
 * - `real-api` (e2e/auth.spec.ts): the live API with a real account from
 *   ADMIN_EMAIL / ADMIN_PASSWORD; skipped without them. One login per run
 *   (the API allows 10 per account per 15 minutes).
 * - `stub-api` (e2e/resilience.spec.ts): e2e/stub-api.mjs plays the API being
 *   down, slow or rate limited — no real account needed.
 * - `speed` (e2e/speed.spec.ts): loader / page / revisit times and the JS
 *   budget (design_plan.md X4), on the same stub app.
 */
const REAL = 3201;
const STUB_APP = 3211;
const STUB_API = 3298;

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  workers: 1,
  reporter: [["list"]],
  use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
  projects: [
    { name: "real-api", testMatch: /auth\.spec\.ts/, use: { baseURL: `http://localhost:${REAL}` } },
    {
      name: "stub-api",
      testMatch: /resilience\.spec\.ts/,
      use: { baseURL: `http://localhost:${STUB_APP}` },
    },
    {
      // Speed budgets (design_plan.md X4) — the same stub app, no real account.
      name: "speed",
      testMatch: /speed\.spec\.ts/,
      use: { baseURL: `http://localhost:${STUB_APP}` },
    },
  ],
  webServer: [
    {
      command: `pnpm -s start -p ${REAL}`,
      url: `http://localhost:${REAL}/en/login`,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "node e2e/stub-api.mjs",
      env: { STUB_PORT: String(STUB_API) },
      url: `http://127.0.0.1:${STUB_API}/__stub/refresh-up`,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `pnpm -s start -p ${STUB_APP}`,
      env: { RIDE_API_URL: `http://127.0.0.1:${STUB_API}/api/v1` },
      url: `http://localhost:${STUB_APP}/en/login`,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
