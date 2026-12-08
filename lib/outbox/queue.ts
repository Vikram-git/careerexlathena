import { getObjectStore } from "@/lib/storage";

export type OutboxPayload = {
  type: "demo_request" | "job_application";
  id: string;
  submittedAt: string;
  source: "careers-site";
  data: Record<string, unknown>;
};

export type OutboxRecord = OutboxPayload & {
  attempts: number;
  nextAttemptAt: string;
  lastError?: string;
  status: "pending" | "sent" | "dead";
};

function pendingKey(id: string) {
  return `outbox/pending/${id}.json`;
}
function sentKey(id: string) {
  return `outbox/sent/${id}.json`;
}
function deadKey(id: string) {
  return `outbox/dead/${id}.json`;
}

export async function enqueueOutbox(payload: OutboxPayload): Promise<void> {
  const store = getObjectStore();
  const record: OutboxRecord = {
    ...payload,
    attempts: 0,
    nextAttemptAt: new Date().toISOString(),
    status: "pending",
  };
  await store.putPrivate(
    pendingKey(payload.id),
    JSON.stringify(record),
    "application/json",
  );
  // Best-effort immediate delivery
  await deliverOutboxItem(record).catch(() => undefined);
}

async function signBody(body: string): Promise<string> {
  const secret = process.env.COMPANY_WEBHOOK_SECRET ?? "local-dev-webhook-secret";
  const { createHmac } = await import("node:crypto");
  return createHmac("sha256", secret).update(body).digest("hex");
}

export async function deliverOutboxItem(
  record: OutboxRecord,
): Promise<{ ok: boolean; error?: string }> {
  const store = getObjectStore();
  const url = process.env.COMPANY_WEBHOOK_URL;
  const body = JSON.stringify({
    type: record.type,
    id: record.id,
    submittedAt: record.submittedAt,
    source: record.source,
    data: record.data,
  });

  if (!url) {
    // Local/dev without webhook: mark sent to avoid dead-letter noise
    record.status = "sent";
    await store.putPrivate(sentKey(record.id), JSON.stringify(record), "application/json");
    await store.deletePrivate(pendingKey(record.id)).catch(() => undefined);
    return { ok: true };
  }

  try {
    const sig = await signBody(body);
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-ExlAthena-Signature": `sha256=${sig}`,
        "X-Idempotency-Key": record.id,
        "X-Timestamp": new Date().toISOString(),
      },
      body,
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      throw new Error(`Webhook HTTP ${res.status}`);
    }
    record.status = "sent";
    record.lastError = undefined;
    await store.putPrivate(sentKey(record.id), JSON.stringify(record), "application/json");
    await store.deletePrivate(pendingKey(record.id)).catch(() => undefined);
    return { ok: true };
  } catch (e) {
    record.attempts += 1;
    record.lastError = e instanceof Error ? e.message : "deliver failed";
    const delayMin = Math.min(60, 2 ** Math.min(record.attempts, 6));
    record.nextAttemptAt = new Date(Date.now() + delayMin * 60_000).toISOString();
    if (record.attempts >= 8) {
      record.status = "dead";
      await store.putPrivate(deadKey(record.id), JSON.stringify(record), "application/json");
      await store.deletePrivate(pendingKey(record.id)).catch(() => undefined);
    } else {
      record.status = "pending";
      await store.putPrivate(
        pendingKey(record.id),
        JSON.stringify(record),
        "application/json",
      );
    }
    return { ok: false, error: record.lastError };
  }
}

export async function processPendingOutbox(limit = 20): Promise<number> {
  const store = getObjectStore();
  const keys = await store.listPrivatePrefix("outbox/pending/");
  let done = 0;
  const now = Date.now();
  for (const key of keys.slice(0, limit)) {
    const obj = await store.getPrivate(key);
    if (!obj) continue;
    const record = JSON.parse(obj.body.toString("utf8")) as OutboxRecord;
    if (Date.parse(record.nextAttemptAt) > now) continue;
    await deliverOutboxItem(record);
    done += 1;
  }
  return done;
}

export async function listOutbox(
  status: "pending" | "sent" | "dead",
): Promise<OutboxRecord[]> {
  const store = getObjectStore();
  const keys = await store.listPrivatePrefix(`outbox/${status}/`);
  const out: OutboxRecord[] = [];
  for (const key of keys.slice(0, 100)) {
    const obj = await store.getPrivate(key);
    if (!obj) continue;
    out.push(JSON.parse(obj.body.toString("utf8")) as OutboxRecord);
  }
  return out;
}
