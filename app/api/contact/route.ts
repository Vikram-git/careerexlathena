import { NextResponse } from "next/server";
import { z } from "zod";
import { submitDemoRequest } from "@/lib/contact/submit";
import { guardMutatingApi } from "@/lib/security/api-guard";

const INTEREST_LABELS = [
  "Full platform overview",
  "Demand planning",
  "Inventory optimization",
  "Decision intelligence",
  "Master data",
  "Discovery workshop",
] as const;

const INTEREST_KEYS: Record<string, (typeof INTEREST_LABELS)[number]> = {
  platform: "Full platform overview",
  demand: "Demand planning",
  inventory: "Inventory optimization",
  decisions: "Decision intelligence",
  masterdata: "Master data",
  workshop: "Discovery workshop",
};

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254),
  company: z.string().trim().min(1).max(160),
  interest: z.string().trim().min(1).max(80),
  interestKey: z.string().trim().max(40).optional(),
  message: z.string().trim().max(5000).optional().default(""),
  website: z.string().optional(), // honeypot
});

export async function POST(req: Request) {
  const blocked = guardMutatingApi(req, {
    rateKey: "contact",
    limit: 8,
    windowMs: 60_000,
  });
  if (blocked) return blocked;

  const raw = await req.json().catch(() => null);
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid form" }, { status: 400 });
  }
  if (parsed.data.website) {
    return NextResponse.json({ ok: true }); // bot
  }

  const interest =
    (parsed.data.interestKey && INTEREST_KEYS[parsed.data.interestKey]) ||
    (INTEREST_LABELS.includes(
      parsed.data.interest as (typeof INTEREST_LABELS)[number],
    )
      ? (parsed.data.interest as (typeof INTEREST_LABELS)[number])
      : INTEREST_KEYS[parsed.data.interest]);

  if (!interest) {
    return NextResponse.json({ error: "Invalid interest" }, { status: 400 });
  }

  const record = await submitDemoRequest({
    name: parsed.data.name,
    email: parsed.data.email,
    company: parsed.data.company,
    interest,
    message: parsed.data.message ?? "",
  });

  if (process.env.RESEND_API_KEY && process.env.NOTIFY_EMAIL) {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.CAREERS_FROM_EMAIL ?? "careers@exlathena.com",
        to: [process.env.NOTIFY_EMAIL],
        subject: `Demo request: ${parsed.data.company}`,
        text: `${parsed.data.name} <${parsed.data.email}>\n${interest}\n\n${parsed.data.message}`,
      }),
    }).catch(() => undefined);
  }

  return NextResponse.json({ ok: true, id: record.id });
}
