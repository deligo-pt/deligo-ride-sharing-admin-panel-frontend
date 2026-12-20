import { expect, test } from "@playwright/test";
import { ACCESS_COOKIE, HOME, REFRESH_COOKIE, authCookies, cookie, logIn, logOut } from "./helpers";

/**
 * Real sign-in against the live API (api_plan.md A5), one admin login per
 * run. Needs ADMIN_EMAIL and ADMIN_PASSWORD in the environment — never in a file.
 */
const EMAIL = process.env.ADMIN_EMAIL;
const PASSWORD = process.env.ADMIN_PASSWORD;

test.describe.configure({ mode: "serial" });
test.skip(!EMAIL || !PASSWORD, "Set ADMIN_EMAIL and ADMIN_PASSWORD to run against the live API");

test("unknown account is refused without cookies", async ({ page, context }) => {
  await logIn(page, "nobody-e2e@example.com", "Wrong-pass1!");
  await expect(page.getByText("The e-mail or password is incorrect.")).toBeVisible({
    timeout: 20_000,
  });
  expect(await authCookies(context)).toHaveLength(0);
});

test("sign in, refresh, two tabs, sign out", async ({ page, context }) => {
  await logIn(page, EMAIL!, PASSWORD!);
  await expect(page).toHaveURL(HOME, { timeout: 30_000 });

  // Tokens: httpOnly, invisible to the page.
  const refresh = await cookie(context, REFRESH_COOKIE);
  expect((await cookie(context, ACCESS_COOKIE))?.httpOnly).toBe(true);
  expect(refresh?.httpOnly).toBe(true);
  expect(await page.evaluate(() => document.cookie)).not.toContain(ACCESS_COOKIE);

  // A reload keeps the session.
  await page.reload();
  await expect(page).toHaveURL(HOME);

  // Access token gone → the next request refreshes and rotates both tokens.
  await context.clearCookies({ name: ACCESS_COOKIE });
  await page.reload();
  await expect(page).toHaveURL(HOME);
  expect((await cookie(context, ACCESS_COOKIE))?.value).toBeTruthy();
  expect((await cookie(context, REFRESH_COOKIE))?.value).not.toBe(refresh?.value);

  // Two tabs: signing out in one ends the other.
  const second = await context.newPage();
  await second.goto(page.url());
  await expect(second).toHaveURL(HOME);
  await logOut(page);
  expect(await authCookies(context)).toHaveLength(0);
  // The dialog's heading: the page behind it repeats the text in its error states.
  await expect(second.getByRole("heading", { name: "Your session has ended" })).toBeVisible({
    timeout: 10_000,
  });
  // A protected page (a pending fleet's /onboarding is also the public signup page).
  await second.goto("/en/dashboard");
  await expect(second).toHaveURL(/\/login/);
});
