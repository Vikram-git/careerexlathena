import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { CSRF_COOKIE, CSRF_HEADER } from "./csrf-constants";

function secret(): string {
  return (
    process.env.CSRF_SECRET ??
    process.env.APPLICATION_TOKEN_HMAC_SECRET ??
    "dev-csrf-secret-change-me"
  );
}

export function csrfCookieName(): string {
  return CSRF_COOKIE;
}

export function csrfHeaderName(): string {
  return CSRF_HEADER;
}

export function mintCsrfToken(): string {
  const nonce = randomBytes(16).toString("hex");
  const sig = createHmac("sha256", secret()).update(nonce).digest("hex");
  return `${nonce}.${sig}`;
}

export function verifyCsrfToken(token: string | null | undefined): boolean {
  if (!token || !token.includes(".")) return false;
  const [nonce, sig] = token.split(".");
  if (!nonce || !sig) return false;
  const expected = createHmac("sha256", secret()).update(nonce).digest("hex");
  try {
    const a = Buffer.from(sig, "utf8");
    const b = Buffer.from(expected, "utf8");
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function parseCookieHeader(
  cookieHeader: string | null,
): Record<string, string> {
  if (!cookieHeader) return {};
  const out: Record<string, string> = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

export function allowedOrigins(
  env: NodeJS.ProcessEnv = process.env,
): string[] {
  const primary = env.NEXT_PUBLIC_SITE_ORIGIN ?? "http://localhost:3000";
  const extras = (env.CSRF_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return Array.from(new Set([primary, "http://localhost:3000", ...extras]));
}

export function originAllowed(req: Request): boolean {
  const origins = allowedOrigins();
  const origin = req.headers.get("origin");
  if (origin) return origins.includes(origin);
  const referer = req.headers.get("referer");
  if (!referer) {
    // Non-browser clients (CLI/tests) — allow when CSRF header matches cookie
    return true;
  }
  try {
    const u = new URL(referer);
    return origins.includes(u.origin);
  } catch {
    return false;
  }
}

/**
 * Double-submit: cookie token must match header token; Origin must be allowlisted when present.
 */
export function assertCsrf(req: Request): { ok: true } | { ok: false; status: number; error: string } {
  if (!originAllowed(req)) {
    return { ok: false, status: 403, error: "Origin not allowed" };
  }
  const cookies = parseCookieHeader(req.headers.get("cookie"));
  const cookieToken = cookies[CSRF_COOKIE];
  const headerToken = req.headers.get(CSRF_HEADER);
  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return { ok: false, status: 403, error: "CSRF check failed" };
  }
  if (!verifyCsrfToken(cookieToken)) {
    return { ok: false, status: 403, error: "CSRF token invalid" };
  }
  return { ok: true };
}
