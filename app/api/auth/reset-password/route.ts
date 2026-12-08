import { NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword } from "@/lib/auth/password";
import { getAccount } from "@/lib/auth/users";
import { getObjectStore } from "@/lib/storage";

const schema = z.object({
  token: z.string().min(8),
  password: z.string().min(8).max(128),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }
  const store = getObjectStore();
  const key = `auth/reset/${parsed.data.token}.json`;
  const obj = await store.getPrivate(key);
  if (!obj) {
    return NextResponse.json({ error: "Invalid or expired token" }, { status: 400 });
  }
  const ticket = JSON.parse(obj.body.toString("utf8")) as {
    userId: string;
    expiresAt: string;
  };
  if (Date.parse(ticket.expiresAt) < Date.now()) {
    await store.deletePrivate(key).catch(() => undefined);
    return NextResponse.json({ error: "Invalid or expired token" }, { status: 400 });
  }
  const account = await getAccount(ticket.userId);
  if (!account) {
    return NextResponse.json({ error: "Invalid or expired token" }, { status: 400 });
  }
  account.passwordHash = await hashPassword(parsed.data.password);
  await store.putPrivate(
    `users/${account.userId}/account.json`,
    JSON.stringify(account),
    "application/json",
  );
  await store.deletePrivate(key).catch(() => undefined);
  return NextResponse.json({ ok: true });
}
