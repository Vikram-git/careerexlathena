import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { newId } from "./crypto-id";

export type Role = "candidate" | "recruiter" | "admin";

export type SessionUser = {
  userId: string;
  email: string;
  role: Role;
  name?: string;
};

const ACCESS_COOKIE = "exa_access";
const REFRESH_COOKIE = "exa_refresh";

function accessSecret() {
  const s = process.env.JWT_SECRET ?? process.env.APPLICATION_TOKEN_HMAC_SECRET;
  if (!s || s.length < 16) {
    throw new Error("JWT_SECRET is required");
  }
  return new TextEncoder().encode(s);
}

function refreshSecret() {
  const s = process.env.REFRESH_SECRET ?? process.env.JWT_SECRET;
  if (!s || s.length < 16) {
    throw new Error("REFRESH_SECRET is required");
  }
  return new TextEncoder().encode(s);
}

export async function mintAccessToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    email: user.email,
    role: user.role,
    name: user.name ?? "",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.userId)
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(accessSecret());
}

export async function mintRefreshToken(userId: string): Promise<{
  token: string;
  jti: string;
}> {
  const jti = newId("jti");
  const token = await new SignJWT({ typ: "refresh" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setJti(jti)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(refreshSecret());
  return { token, jti };
}

export async function verifyAccessToken(
  token: string,
): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, accessSecret());
    if (!payload.sub || typeof payload.email !== "string") return null;
    return {
      userId: payload.sub,
      email: payload.email,
      role: (payload.role as Role) ?? "candidate",
      name: typeof payload.name === "string" ? payload.name : undefined,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookies(user: SessionUser): Promise<void> {
  const access = await mintAccessToken(user);
  const { token: refresh, jti } = await mintRefreshToken(user.userId);
  const jar = await cookies();
  const secure = process.env.NODE_ENV === "production";
  jar.set(ACCESS_COOKIE, access, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 15,
  });
  jar.set(REFRESH_COOKIE, refresh, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  // jti stored by caller in S3 for revocation tracking
  void jti;
}

export async function clearSessionCookies(): Promise<void> {
  const jar = await cookies();
  jar.delete(ACCESS_COOKIE);
  jar.delete(REFRESH_COOKIE);
}

export async function getSession(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(ACCESS_COOKIE)?.value;
  if (!token) return null;
  return verifyAccessToken(token);
}

export function requireRole(user: SessionUser, roles: Role[]): void {
  if (!roles.includes(user.role)) {
    const err = new Error("Forbidden") as Error & { status: number };
    err.status = 403;
    throw err;
  }
}
