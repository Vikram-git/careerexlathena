import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession, requireRole } from "@/lib/auth/session";
import { deliverOutboxItem, type OutboxRecord } from "@/lib/outbox/queue";
import { getObjectStore } from "@/lib/storage";

const schema = z.object({ id: z.string().min(3) });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    requireRole(session, ["admin", "recruiter"]);
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid" }, { status: 400 });
  }
  const store = getObjectStore();
  const deadKey = `outbox/dead/${parsed.data.id}.json`;
  const pendingKey = `outbox/pending/${parsed.data.id}.json`;
  const obj =
    (await store.getPrivate(deadKey)) ?? (await store.getPrivate(pendingKey));
  if (!obj) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const record = JSON.parse(obj.body.toString("utf8")) as OutboxRecord;
  record.attempts = 0;
  record.status = "pending";
  record.nextAttemptAt = new Date().toISOString();
  await store.putPrivate(pendingKey, JSON.stringify(record), "application/json");
  await store.deletePrivate(deadKey).catch(() => undefined);
  const result = await deliverOutboxItem(record);
  return NextResponse.json(result);
}
