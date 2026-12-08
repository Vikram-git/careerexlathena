import { NextResponse } from "next/server";
import { z } from "zod";
import { submitDemoRequest } from "@/lib/contact/submit";
import { guardMutatingApi } from "@/lib/security/api-guard";

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254),
  company: z.string().trim().min(1).max(160),
  interest: z.enum([
    "Full platform overview",
    "Demand planning",
    "Inventory optimization",
    "Decision intelligence",
    "Master data",
    "Discovery workshop",
  ]),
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

  const { website: _hp, ...data } = parsed.data;
  void _hp;
  const record = await submitDemoRequest({
    name: data.name,
    email: data.email,
    company: data.company,
    interest: data.interest,
    message: data.message ?? "",
  });

  // Email is best-effort; local mode skips SES/Resend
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
        subject: `Demo request: ${data.company}`,
        text: `${data.name} <${data.email}>\n${data.interest}\n\n${data.message}`,
      }),
    }).catch(() => undefined);
  }

  return NextResponse.json({ ok: true, id: record.id });
}
