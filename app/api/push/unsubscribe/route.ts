import { NextResponse } from "next/server";
import { z } from "zod";
import { createHash } from "node:crypto";
import { guardMutatingApi } from "@/lib/security/api-guard";
import { safeLog } from "@/lib/security/log";
import { getObjectStore, subscriptionKey } from "@/lib/storage";

const bodySchema = z.object({
  topic: z.string().min(1).max(200),
  endpoint: z.string().url(),
});

export async function DELETE(req: Request) {
  const blocked = guardMutatingApi(req, {
    rateKey: "push-unsubscribe",
    limit: 30,
    windowMs: 60_000,
  });
  if (blocked) return blocked;

  try {
    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid body" }, { status: 400 });
    }
    const safeTopic = parsed.data.topic.replace(/[^a-zA-Z0-9/_-]/g, "");
    const hash = createHash("sha256")
      .update(parsed.data.endpoint)
      .digest("hex");
    await getObjectStore().deletePrivate(subscriptionKey(safeTopic, hash));
    return NextResponse.json({ ok: true });
  } catch (e) {
    safeLog("error", "push_unsubscribe_error", {
      name: e instanceof Error ? e.name : "unknown",
    });
    return NextResponse.json({ error: "Unsubscribe failed" }, { status: 500 });
  }
}
