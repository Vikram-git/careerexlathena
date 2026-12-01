import { NextResponse } from "next/server";
import { csrfCookieName, mintCsrfToken } from "@/lib/security/csrf";

/** Issues a double-submit CSRF cookie + returns the token for the header. */
export async function GET() {
  const token = mintCsrfToken();
  const res = NextResponse.json({ token });
  const secure = process.env.NODE_ENV === "production";
  res.cookies.set(csrfCookieName(), token, {
    httpOnly: false, // readable so client can mirror into header
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  return res;
}
