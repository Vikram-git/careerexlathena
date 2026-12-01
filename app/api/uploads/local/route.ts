import { NextResponse } from "next/server";
import { MAX_UPLOAD_BYTES } from "@/lib/schemas/application";
import { guardMutatingApi } from "@/lib/security/api-guard";
import { sniffDocument } from "@/lib/security/magic";
import { safeLog } from "@/lib/security/log";
import { hasAllowedExtension } from "@/lib/security/uploads";
import { getObjectStore } from "@/lib/storage";

/**
 * Local-mode upload target for createPresignedPost tickets.
 * Multipart: ticket, key, Content-Type, file
 */
export async function POST(req: Request) {
  const blocked = guardMutatingApi(req, {
    rateKey: "local-upload",
    limit: 60,
    windowMs: 60_000,
  });
  if (blocked) return blocked;

  try {
    const form = await req.formData();
    const ticket = String(form.get("ticket") ?? "");
    const key = String(form.get("key") ?? "");
    const contentType = String(
      form.get("Content-Type") ?? "application/octet-stream",
    );
    const file = form.get("file");

    if (!ticket || !key || !(file instanceof File)) {
      return NextResponse.json({ error: "Invalid upload" }, { status: 400 });
    }

    const baseName = key.split("/").pop() ?? file.name;
    if (!hasAllowedExtension(baseName) && !hasAllowedExtension(file.name)) {
      return NextResponse.json(
        { error: "File extension not allowed" },
        { status: 400 },
      );
    }

    const store = getObjectStore();
    const ticketObj = await store.getPrivate(`uploads/tickets/${ticket}.json`);
    if (!ticketObj) {
      return NextResponse.json(
        { error: "Invalid or expired ticket" },
        { status: 403 },
      );
    }
    const ticketData = JSON.parse(ticketObj.body.toString("utf8")) as {
      key: string;
      contentType: string;
      maxBytes: number;
      expiresAt: number;
    };
    if (Date.now() > ticketData.expiresAt) {
      return NextResponse.json({ error: "Ticket expired" }, { status: 403 });
    }
    if (ticketData.key !== key) {
      return NextResponse.json({ error: "Key mismatch" }, { status: 403 });
    }
    if (file.size > Math.min(ticketData.maxBytes, MAX_UPLOAD_BYTES)) {
      return NextResponse.json({ error: "File too large" }, { status: 400 });
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const sniff = sniffDocument(buf.subarray(0, 8));
    if (!sniff.ok) {
      return NextResponse.json(
        { error: "File content type not recognized" },
        { status: 400 },
      );
    }

    await store.putPrivate(key, buf, contentType);
    await store
      .deletePrivate(`uploads/tickets/${ticket}.json`)
      .catch(() => undefined);

    return NextResponse.json({ ok: true, key });
  } catch (e) {
    safeLog("error", "local_upload_error", {
      name: e instanceof Error ? e.name : "unknown",
    });
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
