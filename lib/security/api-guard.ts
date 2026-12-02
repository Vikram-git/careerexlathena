import { NextResponse } from "next/server";
import { assertCsrf } from "./csrf";
import { clientIp, rateLimit } from "./rate-limit";

export function guardMutatingApi(
  req: Request,
  opts: { rateKey: string; limit: number; windowMs: number },
): NextResponse | null {
  const ip = clientIp(req);
  const limited = rateLimit({
    key: `${opts.rateKey}:${ip}`,
    limit: opts.limit,
    windowMs: opts.windowMs,
  });
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many requests" },
      {
        status: 429,
        headers: { "Retry-After": String(limited.retryAfterSec) },
      },
    );
  }

  // Skip CSRF in local/blob unless FORCE_CSRF=1 (Vitest + first public launch)
  const mode =
    process.env.CAREERS_STORAGE_MODE ??
    (process.env.BLOB_READ_WRITE_TOKEN &&
    (process.env.VERCEL === "1" || process.env.VERCEL_ENV)
      ? "blob"
      : "local");
  if (
    (mode === "local" || mode === "blob") &&
    process.env.FORCE_CSRF !== "1"
  ) {
    return null;
  }

  const csrf = assertCsrf(req);
  if (!csrf.ok) {
    return NextResponse.json({ error: csrf.error }, { status: csrf.status });
  }
  return null;
}
