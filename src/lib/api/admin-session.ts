import { cookies, headers } from "next/headers";
import type { RoleId } from "@/config/roles";
import { SESSION_COOKIE, encodeSession, type Session } from "@/lib/session";
import {
  displayCookie,
  fromApiTokens,
  tokenCookies,
  type ApiTokens,
  type CookieWrite,
} from "./tokens";

/**
 * Server-side helpers for the real admin sign-in (api_plan.md A3). A plain
 * module, not `"use server"`: its functions must not become actions the
 * browser can call.
 */

/** `data.user` from `/auth/login`. Fields past these are read defensively. */
export type ApiUser = {
  id: string;
  email: string | null;
  phone?: string | null;
  firstName: string | null;
  lastName: string | null;
  /** ADMIN or SUPER_ADMIN here (the `admin` portal). */
  role: string;
  status: string;
  [key: string]: unknown;
};

export async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip");
}

export async function write(writes: CookieWrite[]) {
  const jar = await cookies();
  for (const { name, value, options } of writes) jar.set(name, value, options);
}

/**
 * The panel role from the API role (6 Dec 2026: the login returns `role`
 * ADMIN or SUPER_ADMIN, which answers Q1). SUPER_ADMIN → SUPER_ADMIN; ADMIN →
 * OPERATIONS_ADMIN, the panel's full admin without the super-admin-only parts
 * (proposal). The API enforces the real rights either way (an ADMIN inviting
 * a SUPER_ADMIN gets 403).
 */
export function roleFor(user: ApiUser): RoleId {
  return user.role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "OPERATIONS_ADMIN";
}

/** Login → our cookies (tokens httpOnly, the display session readable). */
export async function completeSignIn(
  user: ApiUser,
  apiTokens: ApiTokens,
  refreshFromCookie?: string,
  mfa = false,
): Promise<Session> {
  const tokens = fromApiTokens(apiTokens, refreshFromCookie);
  const email = user.email ?? user.phone ?? "";
  const role = roleFor(user);
  const session: Session = {
    adminId: user.id,
    name: `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || email,
    email,
    role,
    accountRole: role,
    mfa,
    signedInAt: new Date().toISOString(),
  };
  const writes = tokenCookies(tokens);
  await write([
    ...writes,
    displayCookie(SESSION_COOKIE, encodeSession(session), writes[1]!.options.maxAge),
  ]);
  return session;
}
