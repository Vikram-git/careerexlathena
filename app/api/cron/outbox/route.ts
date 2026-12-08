import { NextResponse } from "next/server";
import { processPendingOutbox } from "@/lib/outbox/queue";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (secret && auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const processed = await processPendingOutbox();
  return NextResponse.json({ ok: true, processed });
}

export async function POST(req: Request) {
  return GET(req);
}
