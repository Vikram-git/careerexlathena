import { NextResponse } from "next/server";
import { getSession, requireRole } from "@/lib/auth/session";
import { listOutbox } from "@/lib/outbox/queue";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    requireRole(session, ["admin", "recruiter"]);
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const [pending, dead, sent] = await Promise.all([
    listOutbox("pending"),
    listOutbox("dead"),
    listOutbox("sent"),
  ]);
  return NextResponse.json({ pending, dead, sent });
}
