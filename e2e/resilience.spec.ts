import { expect, test } from "@playwright/test";
import {
  ACCESS_COOKIE,
  DISPLAY_COOKIE,
  OTHER_PAGE,
  STUB_API,
  authCookies,
  cookie,
  logIn,
  logOut,
} from "./helpers";

/**
 * The API misbehaving (api_plan.md A5), played by e2e/stub-api.mjs: the
 * login e-mail picks what the stub does. No real account is used.
 */
const NETWORK = "We couldn't reach the server. Check the connection and try again.";
const STUB_HOME = /\/en\/dashboard/;

test.describe.configure({ mode: "serial" });

test("API down → retry message, not signed in", async ({ page, context }) => {
  await logIn(page, "down@example.com", "Whatever-1!");
  await expect(page.getByText(NETWORK)).toBeVisible({ timeout: 20_000 });
  expect(await authCookies(context)).toHaveLength(0);
});

test("API slow → gives up after 15 s with the retry message", async ({ page }) => {
  await logIn(page, "slow@example.com", "Whatever-1!");
  await expect(page.getByText(NETWORK)).toBeVisible({ timeout: 30_000 });
});

test("rate limited → the minutes from Retry-After", async ({ page }) => {
  await logIn(page, "limited@example.com", "Whatever-1!");
  await expect(page.getByText(/Try again in 5 minutes/)).toBeVisible({ timeout: 20_000 });
});

test("refresh failing → still signed in, pages keep working", async ({
  page,
  context,
  request,
}) => {
  await logIn(page, "ok@example.com", "Whatever-1!");
  await expect(page).toHaveURL(STUB_HOME, { timeout: 30_000 });
  await request.post(`${STUB_API}/__stub/refresh-down`);
  try {
    await context.clearCookies({ name: ACCESS_COOKIE });
    await page.goto(OTHER_PAGE);
    await expect(page).toHaveURL(new RegExp(OTHER_PAGE));
    expect(await cookie(context, DISPLAY_COOKIE)).toBeTruthy();
  } finally {
    await request.post(`${STUB_API}/__stub/refresh-up`);
  }
});

test("two tabs: signing out in one ends the other", async ({ page, context }) => {
  await logIn(page, "ok@example.com", "Whatever-1!");
  await expect(page).toHaveURL(STUB_HOME, { timeout: 30_000 });
  const second = await context.newPage();
  await second.goto(OTHER_PAGE);
  await expect(second).toHaveURL(new RegExp(OTHER_PAGE));
  await logOut(page);
  await expect(second.getByText("Your session has ended")).toBeVisible({ timeout: 10_000 });
  await second.goto("/en/dashboard");
  await expect(second).toHaveURL(/\/login/);
});

test("fleet manager review opens as a full page, like food's (design_plan.md X6b)", async ({
  page,
}) => {
  await logIn(page, "ok@example.com", "Whatever-1!");
  await expect(page).toHaveURL(STUB_HOME, { timeout: 20_000 });
  await page.goto("/en/fleet-managers/requests");
  await page.getByRole("link", { name: "Review" }).first().click();
  await expect(page).toHaveURL(/\/fleet-managers\/requests\/usr_stub_operator$/);
  await expect(page.locator("main article h1")).toHaveText("Sample Fleet");
  await expect(page.locator("main details")).toHaveCount(4);
  // Decisions only open their dialog here; the stub has no write endpoints.
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
});
