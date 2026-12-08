import { NextResponse } from "next/server";
import {
  ApplicationConflictError,
  ApplicationValidationError,
  submitApplication,
} from "@/lib/applications/submit";
import { getSession } from "@/lib/auth/session";
import { guardMutatingApi } from "@/lib/security/api-guard";
import { clientIp } from "@/lib/security/rate-limit";
import { safeLog } from "@/lib/security/log";
import { verifyTurnstileToken } from "@/lib/security/turnstile";

export async function POST(req: Request) {
  const blocked = guardMutatingApi(req, {
    rateKey: "applications",
    limit: 20,
    windowMs: 60_000,
  });
  if (blocked) return blocked;

  try {
    const body = await req.json();
    // Honeypot — bots fill this; humans never see it
    if (body?.website || body?.companyUrl) {
      return NextResponse.json({ error: "Rejected" }, { status: 400 });
    }

    const captcha = await verifyTurnstileToken(
      typeof body?.turnstileToken === "string" ? body.turnstileToken : null,
      clientIp(req),
    );
    if (!captcha.ok) {
      return NextResponse.json({ error: captcha.error }, { status: 400 });
    }

    const { website: _w, companyUrl: _c, turnstileToken: _t, ...payload } =
      body ?? {};
    void _w;
    void _c;
    void _t;

    const session = await getSession();
    const result = await submitApplication(payload, {
      userId: session?.userId ?? null,
    });
    return NextResponse.json(
      {
        applicationId: result.applicationId,
        trackingToken: result.trackingToken,
      },
      { status: 201 },
    );
  } catch (e) {
    if (e instanceof ApplicationConflictError) {
      return NextResponse.json(
        { error: e.message, code: "already_applied" },
        { status: 409 },
      );
    }
    if (e instanceof ApplicationValidationError) {
      return NextResponse.json(
        { error: e.message, details: e.details },
        { status: 400 },
      );
    }
    safeLog("error", "application_submit_error", {
      name: e instanceof Error ? e.name : "unknown",
    });
    return NextResponse.json({ error: "Submit failed" }, { status: 500 });
  }
}
