import { NextResponse } from "next/server";
import { findApplicationById } from "@/lib/applications/submit";
import { getSession, requireRole } from "@/lib/auth/session";
import { getObjectStore } from "@/lib/storage";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    requireRole(session, ["admin", "recruiter"]);
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(req.url);
  const jobId = url.searchParams.get("jobId");
  const statusFilter = url.searchParams.get("status");
  const store = getObjectStore();

  const indexKeys = jobId
    ? await store.listPrivatePrefix(`indexes/job/${jobId}/`)
    : await store.listPrivatePrefix("applications/");

  const ids = new Set<string>();
  if (jobId) {
    for (const key of indexKeys) {
      if (!key.endsWith(".json")) continue;
      const base = key.split("/").pop()?.replace(/\.json$/, "");
      if (base) ids.add(base);
    }
  } else {
    for (const key of indexKeys) {
      if (!key.endsWith("/application.json")) continue;
      const parts = key.split("/");
      const id = parts[parts.length - 2];
      if (id) ids.add(id);
    }
  }

  const items = [];
  for (const applicationId of [...ids].slice(0, 100)) {
    const found = await findApplicationById(applicationId);
    if (!found) continue;
    const status =
      typeof found.status === "object"
        ? ((found.status as { status?: string }).status ?? "submitted")
        : "submitted";
    if (statusFilter && status !== statusFilter) continue;
    const app = found.application as {
      jobId?: string;
      jobSlug?: string;
      jobTitle?: string;
      createdAt?: string;
      candidate?: { email?: string; firstName?: string; lastName?: string };
    };
    items.push({
      applicationId,
      jobId: app.jobId,
      jobSlug: app.jobSlug,
      jobTitle: app.jobTitle,
      status,
      createdAt: app.createdAt,
      candidate: app.candidate,
    });
  }
  return NextResponse.json({ items });
}
