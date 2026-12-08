import { NextResponse } from "next/server";
import { findApplicationById } from "@/lib/applications/submit";
import { getSession } from "@/lib/auth/session";
import { getObjectStore } from "@/lib/storage";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const store = getObjectStore();
  const keys = await store.listPrivatePrefix(`indexes/user/${session.userId}/`);
  const items = [];
  for (const key of keys) {
    if (!key.endsWith(".json")) continue;
    const idxObj = await store.getPrivate(key);
    if (!idxObj) continue;
    const idx = JSON.parse(idxObj.body.toString("utf8")) as {
      applicationId: string;
      jobId?: string;
      jobSlug?: string;
      createdAt?: string;
    };
    const found = await findApplicationById(idx.applicationId);
    const status =
      found && typeof found.status === "object"
        ? ((found.status as { status?: string }).status ?? "submitted")
        : "submitted";
    const app = found?.application as
      | { jobTitle?: string; jobSlug?: string; jobId?: string }
      | undefined;
    items.push({
      applicationId: idx.applicationId,
      jobId: app?.jobId ?? idx.jobId,
      jobSlug: app?.jobSlug ?? idx.jobSlug,
      jobTitle: app?.jobTitle,
      status,
      createdAt: idx.createdAt,
    });
  }
  items.sort((a, b) =>
    String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")),
  );
  return NextResponse.json({ items });
}
