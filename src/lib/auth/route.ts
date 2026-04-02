import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import type { Role } from "@/lib/types";
import { hasRequiredRole, SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/shared";

export async function getRequestSession(request: NextRequest | Request) {
  const cookieHeader =
    "cookies" in request && typeof request.cookies?.get === "function"
      ? request.cookies.get(SESSION_COOKIE_NAME)?.value
      : undefined;

  if (cookieHeader) {
    return verifySessionToken(cookieHeader);
  }

  const cookieValue = request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE_NAME}=`))
    ?.split("=")[1];

  return verifySessionToken(cookieValue);
}

export async function requireRequestRole(request: NextRequest | Request, allowedRoles: Role[]) {
  const session = await getRequestSession(request);

  if (!session) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }

  if (!hasRequiredRole(session.role, allowedRoles)) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return {
    ok: true as const,
    session,
  };
}
