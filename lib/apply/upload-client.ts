import type { LocalFileMeta } from "@/lib/schemas/application";
import { csrfHeaders } from "@/lib/security/csrf-client";
import { cacheUploadFile } from "./upload-cache";

/** Browser helper: presign → POST multipart → return server LocalFileMeta */
export async function uploadFileToStore(
  file: File,
  kind: LocalFileMeta["kind"],
): Promise<LocalFileMeta> {
  const csrf = await csrfHeaders().catch(() => ({} as Record<string, string>));
  const presignRes = await fetch("/api/uploads/presign", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...csrf },
    body: JSON.stringify({
      fileName: file.name,
      contentType: file.type || "application/octet-stream",
      contentLength: file.size,
      kind,
    }),
  });
  if (!presignRes.ok) {
    throw new Error("Could not prepare upload");
  }
  const presign = (await presignRes.json()) as {
    uploadId: string;
    url: string;
    fields: Record<string, string>;
    meta: {
      fileName: string;
      mimeType: string;
      size: number;
      kind: LocalFileMeta["kind"];
    };
  };

  const form = new FormData();
  for (const [k, v] of Object.entries(presign.fields)) {
    form.append(k, v);
  }
  form.append("file", file);

  const uploadRes = await fetch(presign.url, {
    method: "POST",
    body: form,
    credentials: "same-origin",
    headers: csrf,
  });
  if (!uploadRes.ok) {
    throw new Error("Upload failed");
  }

  // Keep bytes for submit on ephemeral hosts (Vercel /tmp is per-instance).
  await cacheUploadFile(presign.uploadId, file, kind).catch(() => undefined);

  return {
    uploadId: presign.uploadId,
    fileName: presign.meta.fileName,
    mimeType: presign.meta.mimeType,
    size: file.size,
    kind,
  };
}
