import { expect, type BrowserContext, type Page } from "@playwright/test";

export const ACCESS_COOKIE = "ride-admin-at";
export const REFRESH_COOKIE = "ride-admin-rt";
export const DISPLAY_COOKIE = "deligo-session";
export const STUB_API = "http://127.0.0.1:3298";
export const HOME = /\/en\/dashboard/;
export const OTHER_PAGE = "/en/rides";

export async function logIn(page: Page, email: string, password: string) {
  await page.goto("/en/login");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export async function cookie(context: BrowserContext, name: string) {
  return (await context.cookies()).find((c) => c.name === name);
}

export async function authCookies(context: BrowserContext) {
  return (await context.cookies()).filter((c) =>
    [ACCESS_COOKIE, REFRESH_COOKIE, DISPLAY_COOKIE].includes(c.name),
  );
}

/** "Log out" is in the header on some pages and in the account menu on others. */
export async function logOut(page: Page) {
  const direct = page.getByRole("button", { name: /^log out$/i });
  if (await direct.isVisible()) await direct.click();
  else {
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: /log out/i }).click();
  }
  await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
}
