import { getStorageConfig } from "./config";
import { LocalObjectStore } from "./local-store";
import { S3ObjectStore } from "./s3-store";
import type { ObjectStore } from "./types";

let cached: ObjectStore | null = null;

export function getObjectStore(): ObjectStore {
  if (cached) return cached;
  const cfg = getStorageConfig();
  cached = cfg.CAREERS_STORAGE_MODE === "s3"
    ? new S3ObjectStore(cfg)
    : new LocalObjectStore();
  return cached;
}

export function resetObjectStoreForTests(): void {
  cached = null;
}

export * from "./paths";
export * from "./config";
export type { ObjectStore } from "./types";
