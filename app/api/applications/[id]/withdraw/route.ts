import { NextResponse } from "next/server";
import { findApplicationById } from "@/lib/applications/submit";
import { getSession } from "@/lib/auth/session";
import { getObjectStore, statusJsonKey } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: Request, ctx: Ctx) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await ctx.params;
  const store = getObjectStore();
  const idx = await store.getPrivate(
    `indexes/user/${session.userId}/${id}.json`,
  );
  if (!idx) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const found = await findApplicationById(id);
  if (!found) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const prev = found.status as {
    status?: string;
    history?: Array<{ status: string; at: string }>;
  };
  if (prev.status === "withdrawn") {
    return NextResponse.json({ ok: true, status: "withdrawn" });
  }
  const now = new Date().toISOString();
  const next = {
    ...prev,
    applicationId: id,
    status: "withdrawn",
    updatedAt: now,
    history: [...(prev.history ?? []), { status: "withdrawn", at: now }],
  };
  await store.putPrivate(
    statusJsonKey(found.prefix),
    JSON.stringify(next),
    "application/json",
    found.statusEtag ? { ifMatch: found.statusEtag } : undefined,
  );
  return NextResponse.json({ ok: true, status: "withdrawn" });
}
