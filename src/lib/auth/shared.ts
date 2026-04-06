import type { Role } from "@/lib/types";

export const SESSION_COOKIE_NAME = "noon-session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 12;

export type AuthSession = {
  role: Role;
  userId?: string;
  userName?: string;
  issuedAt: string;
  expiresAt: string;
};

const rolePasswordEnvMap: Record<Role, string> = {
  manager: "AUTH_MANAGER_PASSWORD",
  onsite: "AUTH_ONSITE_PASSWORD",
  design: "AUTH_DESIGN_PASSWORD",
};

function getSessionSecret() {
  return process.env.AUTH_SESSION_SECRET ?? "";
}

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });

  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function importSigningKey() {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error("Missing AUTH_SESSION_SECRET.");
  }

  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
}

async function signValue(value: string) {
  const key = await importSigningKey();
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return toBase64Url(new Uint8Array(signature));
}

function isRole(value: string): value is Role {
  return value === "manager" || value === "onsite" || value === "design";
}

export function getConfiguredRoles() {
  return (["manager", "onsite"] as Role[]).filter((role) => Boolean(process.env[rolePasswordEnvMap[role]]));
}

export function getDefaultPathForRole(role: Role) {
  if (role === "manager") return "/manager";
  if (role === "design") return "/";
  return "/onsite";
}

export function getDefaultPathForSession(session: Pick<AuthSession, "role" | "userId">) {
  if (session.role === "onsite" && session.userId) {
    return `/onsite/${session.userId}`;
  }

  return getDefaultPathForRole(session.role);
}

export function getAllowedRolesForPath(pathname: string): Role[] | null {
  if (
    pathname.startsWith("/login") ||
    pathname.startsWith("/api/auth/") ||
    pathname.startsWith("/api/health") ||
    pathname === "/favicon.ico"
  ) {
    return null;
  }

  if (pathname.startsWith("/manager") || pathname.startsWith("/api/dashboard/manager")) {
    return ["manager"];
  }

  if (pathname.startsWith("/calendar") || pathname.startsWith("/api/calendar")) {
    return ["manager", "onsite"];
  }

  if (pathname.startsWith("/design") || pathname.startsWith("/api/dashboard/design")) {
    return ["manager", "onsite"];
  }

  if (pathname.startsWith("/onsite") || pathname.startsWith("/api/dashboard/onsite")) {
    return ["manager", "onsite"];
  }

  if (pathname.startsWith("/api/")) {
    return ["manager", "onsite", "design"];
  }

  return ["manager", "onsite", "design"];
}

export function getRolePassword(role: Role) {
  return process.env[rolePasswordEnvMap[role]] ?? "";
}

export function hasRequiredRole(role: Role, allowedRoles: Role[]) {
  return allowedRoles.includes(role);
}

export async function createSessionToken(role: Role, options?: { userId?: string; userName?: string }) {
  const issuedAt = new Date();
  const expiresAt = new Date(issuedAt.getTime() + SESSION_MAX_AGE_SECONDS * 1000);
  const session: AuthSession = {
    role,
    userId: options?.userId || undefined,
    userName: options?.userName || undefined,
    issuedAt: issuedAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };
  const payload = JSON.stringify(session);
  const payloadSegment = toBase64Url(new TextEncoder().encode(payload));
  const signature = await signValue(payloadSegment);
  return `${payloadSegment}.${signature}`;
}

export async function verifySessionToken(token?: string | null): Promise<AuthSession | null> {
  if (!token) return null;

  const [payloadSegment, signature] = token.split(".");
  if (!payloadSegment || !signature) return null;

  const expectedSignature = await signValue(payloadSegment);
  if (signature !== expectedSignature) return null;

  try {
    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(payloadSegment))) as Partial<AuthSession>;
    if (!payload.role || !isRole(payload.role) || !payload.expiresAt || !payload.issuedAt) {
      return null;
    }

    if (payload.userId !== undefined && typeof payload.userId !== "string") {
      return null;
    }

    if (payload.userName !== undefined && typeof payload.userName !== "string") {
      return null;
    }

    if (Date.parse(payload.expiresAt) <= Date.now()) {
      return null;
    }

    return {
      role: payload.role,
      userId: payload.userId,
      userName: payload.userName,
      issuedAt: payload.issuedAt,
      expiresAt: payload.expiresAt,
    };
  } catch {
    return null;
  }
}
