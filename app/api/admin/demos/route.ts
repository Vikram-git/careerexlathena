import { NextResponse } from "next/server";
import { getSession, requireRole } from "@/lib/auth/session";
import { getObjectStore } from "@/lib/storage";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    requireRole(session, ["admin", "recruiter"]);
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const store = getObjectStore();
  const keys = await store.listPrivatePrefix("demo-requests/");
  const items = [];
  for (const key of keys.slice(-50).reverse()) {
    if (!key.endsWith(".json")) continue;
    const obj = await store.getPrivate(key);
    if (!obj) continue;
    items.push(JSON.parse(obj.body.toString("utf8")));
  }
  return NextResponse.json({ items });
}
