import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getAllowedRolesForPath, getDefaultPathForSession, SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/shared";

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const allowedRoles = getAllowedRolesForPath(pathname);

  if (!allowedRoles) {
    const session = await verifySessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (pathname === "/login" && session) {
      return NextResponse.redirect(new URL(getDefaultPathForSession(session), request.url));
    }
    return NextResponse.next();
  }

  const session = await verifySessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (session.role === "onsite" && session.userId) {
    if (pathname === "/onsite") {
      return NextResponse.redirect(new URL(`/onsite/${session.userId}`, request.url));
    }

    if (pathname.startsWith("/onsite/")) {
      const ownerId = pathname.split("/")[2];
      if (ownerId && ownerId !== session.userId) {
        return NextResponse.redirect(new URL(`/onsite/${session.userId}`, request.url));
      }
    }
  }

  if (!allowedRoles.includes(session.role)) {
    return NextResponse.redirect(new URL(getDefaultPathForSession(session), request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
