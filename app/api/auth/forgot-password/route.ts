import { NextResponse } from "next/server";
import { z } from "zod";
import { newId } from "@/lib/auth/crypto-id";
import { findUserIdByEmail } from "@/lib/auth/users";
import { getObjectStore } from "@/lib/storage";

const schema = z.object({ email: z.string().email() });

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: true });
  }
  const userId = await findUserIdByEmail(parsed.data.email);
  if (userId) {
    const token = newId("rst");
    const store = getObjectStore();
    await store.putPrivate(
      `auth/reset/${token}.json`,
      JSON.stringify({
        userId,
        expiresAt: new Date(Date.now() + 30 * 60_000).toISOString(),
      }),
      "application/json",
    );
    // Local demo visibility
    console.info("[auth] password reset token", token);
  }
  return NextResponse.json({ ok: true });
}
