import { NextResponse } from "next/server";
import { z } from "zod";
import { notifyJobPublished, sendPushToTopic } from "@/lib/push/sender";

/**
 * Internal/local dispatch endpoint for push sends.
 * Protect with PUSH_DISPATCH_SECRET in non-local environments.
 */
const bodySchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("topic"),
    topic: z.string().min(1),
    title: z.string().min(1),
    body: z.string().min(1),
    tag: z.string().optional(),
    url: z.string().optional(),
  }),
  z.object({
    type: z.literal("job.published"),
    slug: z.string(),
    title: z.string(),
    countryCode: z.string(),
    department: z.string(),
  }),
]);

export async function POST(req: Request) {
  const mode = process.env.CAREERS_STORAGE_MODE ?? "local";
  const secret = process.env.PUSH_DISPATCH_SECRET;
  if (mode !== "local") {
    const header = req.headers.get("x-push-dispatch-secret");
    if (!secret || header !== secret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const parsed = bodySchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  if (parsed.data.type === "job.published") {
    await notifyJobPublished(parsed.data);
    return NextResponse.json({ ok: true });
  }

  const result = await sendPushToTopic(parsed.data.topic, {
    title: parsed.data.title,
    body: parsed.data.body,
    tag: parsed.data.tag,
    data: { url: parsed.data.url ?? "/careers" },
  });
  return NextResponse.json({ ok: true, ...result });
}
