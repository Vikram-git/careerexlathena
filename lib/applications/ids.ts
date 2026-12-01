import { createHash } from "node:crypto";
import { ulid } from "ulid";

export function newApplicationId(when = new Date()): string {
  const year = when.getUTCFullYear();
  return `EXL-${year}-${ulid().slice(0, 10).toUpperCase()}`;
}

export function emailDedupeHash(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}

export function endpointHash(endpoint: string): string {
  return createHash("sha256").update(endpoint).digest("hex");
}
