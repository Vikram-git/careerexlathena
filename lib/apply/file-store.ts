/**
 * IndexedDB blob store for apply uploads.
 * Files stay on-device until submit (Phase 4 moves them via presigned POST).
 */
import { ulid } from "ulid";
import {
  ALLOWED_RESUME_EXT,
  ALLOWED_RESUME_MIME,
  MAX_UPLOAD_BYTES,
  type LocalFileMeta,
} from "@/lib/schemas/application";

const DB_NAME = "exlc-apply-files";
const STORE = "files";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "uploadId" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function putFile(
  file: File,
  kind: LocalFileMeta["kind"],
): Promise<LocalFileMeta> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("File must be 5MB or smaller");
  }
  const lower = file.name.toLowerCase();
  const extOk = ALLOWED_RESUME_EXT.some((ext) => lower.endsWith(ext));
  if (kind === "resume" && !extOk) {
    throw new Error("Resume must be PDF, DOC, or DOCX");
  }
  if (
    kind === "resume" &&
    file.type &&
    !(ALLOWED_RESUME_MIME as readonly string[]).includes(file.type)
  ) {
    // Some browsers leave type empty for docx — extension check is enough
    if (file.type.length > 0) {
      throw new Error("Unsupported resume file type");
    }
  }

  const uploadId = `local_${ulid()}`;
  const meta: LocalFileMeta = {
    uploadId,
    fileName: file.name.replace(/[^\w.\- ()]/g, "_").slice(0, 255),
    mimeType: file.type || "application/octet-stream",
    size: file.size,
    kind,
  };

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put({ ...meta, blob: file });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return meta;
}

export async function getFile(uploadId: string): Promise<File | null> {
  const db = await openDb();
  const row = await new Promise<{ blob: File } | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(uploadId);
    req.onsuccess = () => resolve(req.result as { blob: File } | undefined);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return row?.blob ?? null;
}

export async function removeFile(uploadId: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(uploadId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

/** Lightweight magic-byte sniff for PDF / ZIP-based DOCX. */
export async function sniffAllowed(file: File): Promise<boolean> {
  const buf = await file.slice(0, 8).arrayBuffer();
  const bytes = new Uint8Array(buf);
  // PDF %PDF
  if (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  ) {
    return true;
  }
  // ZIP (DOCX) PK
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    return true;
  }
  // Legacy DOC often D0 CF 11 E0
  if (
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0
  ) {
    return true;
  }
  return false;
}
