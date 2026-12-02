import { NextResponse } from "next/server";
import { z } from "zod";
import { updateApplicationStatus } from "@/lib/applications/status";

const bodySchema = z.object({
  status: z.string().min(1).max(80),
  note: z.string().max(500).optional(),
  secret: z.string().optional(),
});

/**
 * Recruiter/internal status update — triggers push + SES fallback.
 * In non-local mode requires STATUS_UPDATE_SECRET.
 */
export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const parsed = bodySchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const mode =
    process.env.CAREERS_STORAGE_MODE ??
    (process.env.BLOB_READ_WRITE_TOKEN &&
    (process.env.VERCEL === "1" || process.env.VERCEL_ENV)
      ? "blob"
      : "local");
  const expected = process.env.STATUS_UPDATE_SECRET;
  if (mode !== "local") {
    if (!expected || parsed.data.secret !== expected) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  } else if (expected && parsed.data.secret && parsed.data.secret !== expected) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await updateApplicationStatus({
    applicationId: id,
    status: parsed.data.status,
    note: parsed.data.note,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 409 });
  }
  return NextResponse.json({ ok: true, etag: result.etag });
}
