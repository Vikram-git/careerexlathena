import { NextResponse } from "next/server";
import { z } from "zod";
import { setSessionCookies } from "@/lib/auth/session";
import { registerUser } from "@/lib/auth/users";
import { guardMutatingApi } from "@/lib/security/api-guard";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  name: z.string().min(1).max(120),
});

export async function POST(req: Request) {
  const blocked = guardMutatingApi(req, {
    rateKey: "auth-register",
    limit: 10,
    windowMs: 60_000,
  });
  if (blocked) return blocked;

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }
  try {
    const account = await registerUser(parsed.data);
    await setSessionCookies({
      userId: account.userId,
      email: account.email,
      role: account.role,
      name: account.name,
    });
    return NextResponse.json({
      ok: true,
      user: {
        userId: account.userId,
        email: account.email,
        role: account.role,
        name: account.name,
      },
    });
  } catch (e) {
    const status = (e as { status?: number }).status ?? 500;
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Register failed" },
      { status },
    );
  }
}
