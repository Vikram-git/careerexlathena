import { NextResponse } from "next/server";
import { z } from "zod";
import { createHash } from "node:crypto";
import { guardMutatingApi } from "@/lib/security/api-guard";
import { safeLog } from "@/lib/security/log";
import { getObjectStore, subscriptionKey } from "@/lib/storage";

const bodySchema = z.object({
  topic: z.string().min(1).max(200),
  subscription: z.object({
    endpoint: z.string().url(),
    keys: z.object({
      p256dh: z.string().min(1),
      auth: z.string().min(1),
    }),
  }),
});

export async function POST(req: Request) {
  const blocked = guardMutatingApi(req, {
    rateKey: "push-subscribe",
    limit: 30,
    windowMs: 60_000,
  });
  if (blocked) return blocked;

  try {
    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid body" }, { status: 400 });
    }
    const { topic, subscription } = parsed.data;
    const safeTopic = topic.replace(/[^a-zA-Z0-9/_-]/g, "");
    const hash = createHash("sha256").update(subscription.endpoint).digest("hex");
    const store = getObjectStore();
    await store.putPrivate(
      subscriptionKey(safeTopic, hash),
      JSON.stringify({
        topic: safeTopic,
        subscription,
        createdAt: new Date().toISOString(),
      }),
      "application/json",
    );
    return NextResponse.json({ ok: true });
  } catch (e) {
    safeLog("error", "push_subscribe_error", {
      name: e instanceof Error ? e.name : "unknown",
    });
    return NextResponse.json({ error: "Subscribe failed" }, { status: 500 });
  }
}
