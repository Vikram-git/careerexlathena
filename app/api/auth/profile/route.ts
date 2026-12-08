import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { saveProfile } from "@/lib/auth/users";

const schema = z.object({
  phone: z.string().max(40).optional(),
  location: z.string().max(200).optional(),
  linkedin: z.string().max(300).optional(),
  github: z.string().max(300).optional(),
  portfolio: z.string().max(300).optional(),
  skills: z.array(z.string().max(60)).max(40).optional(),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid profile" }, { status: 400 });
  }
  const profile = await saveProfile(session.userId, parsed.data);
  return NextResponse.json({ ok: true, profile });
}
