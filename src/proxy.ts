import { NextResponse, type NextRequest } from "next/server";
import { hasLocale } from "next-intl";
import createMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";
import { SESSION_COOKIE, isGuestPath, isOpenPath, parseSession } from "@/lib/session";
import { finishSession, prepareSession } from "@/lib/api/proxy-session";
import { isApiAuth } from "@/lib/api/config";

// Next 16 "proxy" (formerly middleware).
// 1. next-intl adds the locale prefix — `/` → `/pt`, `/rides` → `/pt/rides`.
// 2. Route protection (P6, an optimistic cookie check): signed out → the
//    login page with `?next=`; signed in → away from login / forgot password.
// 3. Real sign-in (api_plan.md D3): refresh the API access token first, so the
//    page or server action below never runs with an expired one.
const intl = createMiddleware(routing);

export default async function proxy(request: NextRequest) {
  // Real sign-in (A3): a display cookie without tokens is a demo or stale session → signed out.
  const update = await prepareSession(request, {
    displayCookie: SESSION_COOKIE,
    requireTokens: isApiAuth(),
  });
  return finishSession(request, route(request), update);
}

function route(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;
  const [, locale, ...rest] = pathname.split("/");

  // Unprefixed paths are only redirected by next-intl; the next request lands here again.
  if (locale && hasLocale(routing.locales, locale)) {
    const path = `/${rest.join("/")}`;
    const signedIn = parseSession(request.cookies.get(SESSION_COOKIE)?.value) !== null;

    if (signedIn && isGuestPath(path)) {
      return NextResponse.redirect(new URL(`/${locale}/dashboard`, request.url));
    }
    if (!signedIn && !isGuestPath(path) && !isOpenPath(path)) {
      const login = new URL(`/${locale}/login`, request.url);
      if (path !== "/") login.searchParams.set("next", `${path}${search}`);
      return NextResponse.redirect(login);
    }
  }

  return intl(request);
}

export const config = {
  // Everything except Next internals, Vercel internals and files with an extension.
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
