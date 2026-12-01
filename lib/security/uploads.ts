import {
  ALLOWED_RESUME_EXT,
  ALLOWED_RESUME_MIME,
} from "@/lib/schemas/application";

export function hasAllowedExtension(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return ALLOWED_RESUME_EXT.some((ext) => lower.endsWith(ext));
}

export function hasAllowedMime(mimeType: string): boolean {
  if (!mimeType) return false;
  return (ALLOWED_RESUME_MIME as readonly string[]).includes(mimeType);
}

/** Extension required; MIME preferred (browsers sometimes omit type). */
export function validateUploadMeta(input: {
  fileName: string;
  mimeType: string;
}): { ok: true } | { ok: false; error: string } {
  if (!hasAllowedExtension(input.fileName)) {
    return {
      ok: false,
      error: `File extension not allowed. Use ${ALLOWED_RESUME_EXT.join(", ")}`,
    };
  }
  if (input.mimeType && !hasAllowedMime(input.mimeType)) {
    // Allow empty/octet-stream when extension is valid
    if (
      input.mimeType !== "application/octet-stream" &&
      input.mimeType !== ""
    ) {
      return { ok: false, error: "MIME type not allowed for this upload" };
    }
  }
  return { ok: true };
}
