import { NextResponse } from "next/server";
import { z } from "zod";
import { ulid } from "ulid";
import { MAX_UPLOAD_BYTES } from "@/lib/schemas/application";
import { guardMutatingApi } from "@/lib/security/api-guard";
import { sanitizeFilename } from "@/lib/security/filenames";
import { safeLog } from "@/lib/security/log";
import { validateUploadMeta } from "@/lib/security/uploads";
import { getObjectStore, tmpUploadKey } from "@/lib/storage";

const bodySchema = z.object({
  fileName: z.string().min(1).max(255),
  contentType: z.string().min(1).max(200),
  contentLength: z.number().int().positive().max(MAX_UPLOAD_BYTES),
  kind: z.enum(["resume", "coverLetter", "certificate", "other"]),
});

export async function POST(req: Request) {
  const blocked = guardMutatingApi(req, {
    rateKey: "presign",
    limit: 60,
    windowMs: 60_000,
  });
  if (blocked) return blocked;

  try {
    const json = await req.json();
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const fileName = sanitizeFilename(parsed.data.fileName);
    const metaCheck = validateUploadMeta({
      fileName,
      mimeType: parsed.data.contentType,
    });
    if (!metaCheck.ok) {
      return NextResponse.json({ error: metaCheck.error }, { status: 400 });
    }

    const uploadId = ulid().toLowerCase();
    const key = tmpUploadKey(uploadId, fileName);
    const store = getObjectStore();
    const post = await store.createPresignedPost({
      key,
      contentType: parsed.data.contentType,
      maxBytes: MAX_UPLOAD_BYTES,
      expiresSeconds: 300,
    });

    return NextResponse.json({
      uploadId,
      key,
      url: post.url,
      fields: post.fields,
      expiresIn: 300,
      meta: {
        fileName,
        mimeType: parsed.data.contentType,
        size: parsed.data.contentLength,
        kind: parsed.data.kind,
      },
    });
  } catch (e) {
    safeLog("error", "presign_error", {
      name: e instanceof Error ? e.name : "unknown",
    });
    return NextResponse.json({ error: "Presign failed" }, { status: 500 });
  }
}
