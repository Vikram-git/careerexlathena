import webpush from "web-push";
import { getObjectStore } from "@/lib/storage";
import { jobTopic } from "./topics";
import { getVapidConfig } from "./vapid";

export type PushPayload = {
  title: string;
  body: string;
  tag?: string;
  data?: { url?: string; [key: string]: unknown };
};

type StoredSubscription = {
  topic: string;
  subscription: {
    endpoint: string;
    keys: { p256dh: string; auth: string };
  };
};

const CONCURRENCY = 10;
const MAX_ATTEMPTS = 3;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function mapPool<T>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<void>,
): Promise<void> {
  const queue = [...items];
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (queue.length) {
      const item = queue.shift();
      if (item === undefined) return;
      await fn(item);
    }
  });
  await Promise.all(workers);
}

export async function listTopicSubscriptions(
  topic: string,
): Promise<Array<{ key: string; sub: StoredSubscription }>> {
  const store = getObjectStore();
  const prefix = `subscriptions/${topic}/`;
  const keys = await store.listPrivatePrefix(prefix);
  const out: Array<{ key: string; sub: StoredSubscription }> = [];
  for (const key of keys) {
    const obj = await store.getPrivate(key);
    if (!obj) continue;
    try {
      out.push({
        key,
        sub: JSON.parse(obj.body.toString("utf8")) as StoredSubscription,
      });
    } catch {
      /* skip corrupt */
    }
  }
  return out;
}

export async function sendPushToTopic(
  topic: string,
  payload: PushPayload,
): Promise<{ sent: number; removed: number; failed: number }> {
  const vapid = getVapidConfig();
  if (!vapid) {
    return { sent: 0, removed: 0, failed: 0 };
  }
  webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

  const store = getObjectStore();
  const subs = await listTopicSubscriptions(topic);
  let sent = 0;
  let removed = 0;
  let failed = 0;

  await mapPool(subs, CONCURRENCY, async ({ key, sub }) => {
    let attempt = 0;
    while (attempt < MAX_ATTEMPTS) {
      attempt += 1;
      try {
        await webpush.sendNotification(
          sub.subscription,
          JSON.stringify({
            title: payload.title,
            body: payload.body,
            tag: payload.tag ?? topic,
            data: payload.data ?? {},
          }),
        );
        sent += 1;
        return;
      } catch (e) {
        const statusCode =
          e && typeof e === "object" && "statusCode" in e
            ? Number((e as { statusCode: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          await store.deletePrivate(key).catch(() => undefined);
          removed += 1;
          return;
        }
        if (attempt >= MAX_ATTEMPTS) {
          failed += 1;
          // DLQ marker (immutable per attempt batch)
          await store
            .putPrivate(
              `audit/${new Date().toISOString().slice(0, 10)}/push-dlq-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`,
              JSON.stringify({
                type: "push.dlq",
                topic,
                endpointHash: key.split("/").pop(),
                statusCode,
                at: new Date().toISOString(),
              }),
              "application/json",
            )
            .catch(() => undefined);
          return;
        }
        await sleep(200 * 2 ** (attempt - 1));
      }
    }
  });

  return { sent, removed, failed };
}

export async function notifyJobPublished(job: {
  slug: string;
  title: string;
  countryCode: string;
  department: string;
}): Promise<void> {
  await sendPushToTopic(jobTopic(job.countryCode, job.department), {
    title: "New ExlAthena role",
    body: `${job.title} — ${job.department}`,
    tag: `job-${job.slug}`,
    data: { url: `/careers/jobs/${job.slug}` },
  });
}
