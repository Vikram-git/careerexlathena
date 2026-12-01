/** Client-only cache so submit can re-send bytes when tmp storage is ephemeral (Vercel). */

export type CachedUpload = {
  fileName: string;
  mimeType: string;
  kind: string;
  base64: string;
  size: number;
};

const cache = new Map<string, CachedUpload>();

export async function cacheUploadFile(
  uploadId: string,
  file: File,
  kind: string,
): Promise<void> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  cache.set(uploadId, {
    fileName: file.name,
    mimeType: file.type || "application/octet-stream",
    kind,
    base64: btoa(binary),
    size: file.size,
  });
}

export function takeCachedUploads(
  uploadIds: string[],
): Record<string, CachedUpload> {
  const out: Record<string, CachedUpload> = {};
  for (const id of uploadIds) {
    const hit = cache.get(id);
    if (hit) out[id] = hit;
  }
  return out;
}

export function clearCachedUpload(uploadId: string) {
  cache.delete(uploadId);
}
