import { expect, test, type Page } from "@playwright/test";
import { HOME, logIn } from "./helpers";

/**
 * Speed budgets (design_plan.md §C, X4), on the production build against the
 * stub API (e2e/stub-api.mjs) — no real account. Times are taken inside the
 * page (performance.now), from the click to what the admin sees. The demo's
 * fake network delay is switched off.
 *
 * - a reaction (progress bar / skeleton) in < 100 ms on every menu click;
 * - a new page with its rows in < 1 s;
 * - a page visited before in < 300 ms;
 * - the JS the dashboard needs before it loads stays under the budget.
 */
const REACT_MS = 100;
const NEW_PAGE_MS = 1_000;
const CACHED_MS = 300;
/**
 * Compressed JS the dashboard needs before its load event: 316 kB measured
 * 13 Dec 2026 (steady over three runs), plus headroom. Charts (~119 kB) and
 * the sample-data generator (~112 kB) load after the page shows and don't count.
 */
const DASHBOARD_JS_KB = Number(process.env.JS_BUDGET_KB ?? 0) || 360;

test.describe.configure({ mode: "serial" });

// Sample-data pages add a fake 150–600 ms "network" per call (Settings → Demo,
// mock/latency.ts). Off here: the budgets measure the app, not the pretend API.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    window.localStorage.setItem(
      "deligo-ride-admin:demo-settings",
      JSON.stringify({ state: { latency: false }, version: 0 }),
    ),
  );
});

/**
 * Clicks `click` and returns how long until `ready` is on screen, plus when
 * the first reaction (progress bar or a loading skeleton) showed — both in ms.
 */
async function timeClick(page: Page, click: string, ready: string) {
  return page.evaluate(
    ([clickSel, readySel]) =>
      new Promise<{ react: number; ready: number }>((resolve, reject) => {
        const target = document.querySelector<HTMLElement>(clickSel);
        if (!target) return reject(new Error(`nothing matches ${clickSel}`));
        let react = -1;
        const seen = () =>
          document.querySelector(
            '[data-route-progress="loading"], main [role="status"], ' + readySel,
          );
        const check = (t0: number) => {
          if (react < 0 && seen()) react = performance.now() - t0;
          const el = document.querySelector<HTMLElement>(readySel);
          if (el && el.offsetParent !== null) {
            observer.disconnect();
            resolve({ react, ready: performance.now() - t0 });
          }
        };
        const t0 = performance.now();
        const observer = new MutationObserver(() => check(t0));
        observer.observe(document.body, { subtree: true, childList: true, attributes: true });
        target.click();
        check(t0);
        setTimeout(() => {
          observer.disconnect();
          reject(new Error(`${readySel} not shown in 10 s`));
        }, 10_000);
      }),
    [click, ready] as const,
  );
}

/**
 * Wait until the page is idle: right after sign-in the browser builds the
 * sample database (demo pages only) and would delay any click being timed.
 */
async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(
    () => new Promise((resolve) => requestIdleCallback(resolve as () => void, { timeout: 5_000 })),
  );
  await page.waitForTimeout(500);
}

const RIDES_LINK = 'aside a[href$="/rides"]';
const DASHBOARD_LINK = 'aside a[href$="/dashboard"]';
const RIDE_ROW = "main table tbody tr";
const DASHBOARD_READY = "main h1";

test("menu click: reaction < 100 ms, new page < 1 s, revisit < 300 ms", async ({ page }) => {
  await logIn(page, "ok@example.com", "Whatever-1!");
  await expect(page).toHaveURL(HOME, { timeout: 30_000 });
  await expect(page.locator(DASHBOARD_READY)).toBeVisible();
  await settle(page);
  // Open the Rides Management group so its links are on screen.
  await page
    .locator("aside")
    .getByRole("button", { name: /^Rides Management/ })
    .click();
  await expect(page.locator(RIDES_LINK)).toBeVisible();

  const first = await timeClick(page, RIDES_LINK, RIDE_ROW);
  console.log(
    `rides (new): reaction ${first.react.toFixed(0)} ms, rows ${first.ready.toFixed(0)} ms`,
  );
  expect(first.react).toBeGreaterThanOrEqual(0);
  expect(first.react).toBeLessThan(REACT_MS);
  expect(first.ready).toBeLessThan(NEW_PAGE_MS);

  const back = await timeClick(page, DASHBOARD_LINK, DASHBOARD_READY);
  console.log(`dashboard (revisit): ${back.ready.toFixed(0)} ms`);
  expect(back.ready).toBeLessThan(CACHED_MS);

  await page
    .locator("aside")
    .getByRole("button", { name: /^Rides Management/ })
    .click();
  const again = await timeClick(page, RIDES_LINK, RIDE_ROW);
  console.log(`rides (revisit): ${again.ready.toFixed(0)} ms`);
  expect(again.ready).toBeLessThan(CACHED_MS);
});

test("row click: reaction < 100 ms, detail page < 1 s", async ({ page }) => {
  await logIn(page, "ok@example.com", "Whatever-1!");
  await expect(page).toHaveURL(HOME, { timeout: 30_000 });
  await page.goto("/en/rides");
  await expect(page.locator(RIDE_ROW).first()).toBeVisible({ timeout: 20_000 });
  await settle(page);
  const open = await timeClick(page, `${RIDE_ROW} td:nth-child(2)`, "main header h1");
  console.log(
    `ride detail: reaction ${open.react.toFixed(0)} ms, page ${open.ready.toFixed(0)} ms`,
  );
  expect(open.react).toBeGreaterThanOrEqual(0);
  expect(open.react).toBeLessThan(REACT_MS);
  expect(open.ready).toBeLessThan(NEW_PAGE_MS);
});

test("dashboard first load stays within the JS budget", async ({ page }) => {
  await logIn(page, "ok@example.com", "Whatever-1!");
  await expect(page).toHaveURL(HOME, { timeout: 30_000 });
  // A fresh, full page load (not a client-side navigation).
  await page.reload({ waitUntil: "load" });
  await expect(page.locator(DASHBOARD_READY)).toBeVisible();
  await page.waitForTimeout(1_500);
  // Only what the page needs before its load event; lazy chunks (charts, sample
  // data, search dialog) come after and are left out on purpose.
  const kb = await page.evaluate(() => {
    const [nav] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    const cutoff = nav?.loadEventStart || performance.now();
    return (
      performance
        .getEntriesByType("resource")
        .filter(
          (e) =>
            (e as PerformanceResourceTiming).initiatorType === "script" && e.startTime < cutoff,
        )
        .reduce((sum, e) => sum + (e as PerformanceResourceTiming).encodedBodySize, 0) / 1024
    );
  });
  console.log(`dashboard JS: ${kb.toFixed(0)} kB (budget ${DASHBOARD_JS_KB} kB)`);
  expect(kb).toBeLessThan(DASHBOARD_JS_KB);
});
