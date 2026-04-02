import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "@/lib/types";
import {
  createSessionToken,
  getDefaultPathForRole,
  hasRequiredRole,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  verifySessionToken,
} from "@/lib/auth/shared";

export async function getSession() {
  const cookieStore = await cookies();
  return verifySessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
}

export async function createSession(role: Role) {
  const cookieStore = await cookies();
  const token = await createSessionToken(role);
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSession() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function requireRoleAccess(allowedRoles: Role[]) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  if (!hasRequiredRole(session.role, allowedRoles)) {
    redirect(getDefaultPathForRole(session.role));
  }

  return session;
}
