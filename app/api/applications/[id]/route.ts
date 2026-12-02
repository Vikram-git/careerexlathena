import { NextResponse } from "next/server";
import { findApplicationById } from "@/lib/applications/submit";
import { verifyTrackingToken } from "@/lib/security/tokens";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const token = new URL(req.url).searchParams.get("token") ?? "";
  if (!token) {
    return NextResponse.json({ error: "token required" }, { status: 401 });
  }

  const found = await findApplicationById(id);
  if (!found) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const tokenHash = String(found.application.tokenHash ?? "");
  if (!verifyTrackingToken(token, tokenHash)) {
    return NextResponse.json({ error: "Invalid token" }, { status: 403 });
  }

  // Return status + non-sensitive summary (no full PII dump beyond what applicant already knows)
  const candidate = found.application.candidate as
    | { firstName?: string; email?: string }
    | undefined;

  return NextResponse.json({
    applicationId: id,
    jobId: found.application.jobId,
    jobSlug: found.application.jobSlug,
    jobTitle: found.application.jobTitle,
    status: found.status,
    candidate: {
      firstName: candidate?.firstName,
      email: candidate?.email
        ? maskEmail(String(candidate.email))
        : undefined,
    },
    aiScreeningOptOut: found.application.aiScreeningOptOut,
  });
}

function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!user || !domain) return "***";
  const visible = user.slice(0, 1);
  return `${visible}***@${domain}`;
}
