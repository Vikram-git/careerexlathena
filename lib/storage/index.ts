import { BlobObjectStore } from "./blob-store";
import { getStorageConfig } from "./config";
import { LocalObjectStore } from "./local-store";
import { S3ObjectStore } from "./s3-store";
import type { ObjectStore } from "./types";

let cached: ObjectStore | null = null;

export function getObjectStore(): ObjectStore {
  if (cached) return cached;
  const cfg = getStorageConfig();
  if (cfg.CAREERS_STORAGE_MODE === "s3") {
    cached = new S3ObjectStore(cfg);
  } else if (cfg.CAREERS_STORAGE_MODE === "blob") {
    cached = new BlobObjectStore();
  } else {
    cached = new LocalObjectStore();
  }
  return cached;
}

export function resetObjectStoreForTests(): void {
  cached = null;
}

export * from "./paths";
export * from "./config";
export type { ObjectStore } from "./types";
