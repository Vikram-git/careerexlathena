import { NextResponse } from "next/server";
import { z } from "zod";
import { setSessionCookies } from "@/lib/auth/session";
import { authenticate, ensureSeedAdmin } from "@/lib/auth/users";
import { guardMutatingApi } from "@/lib/security/api-guard";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(128),
});

export async function POST(req: Request) {
  const blocked = guardMutatingApi(req, {
    rateKey: "auth-login",
    limit: 20,
    windowMs: 60_000,
  });
  if (blocked) return blocked;

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }
  try {
    await ensureSeedAdmin().catch(() => undefined);
    const account = await authenticate(parsed.data.email, parsed.data.password);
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
      { error: e instanceof Error ? e.message : "Login failed" },
      { status },
    );
  }
}
