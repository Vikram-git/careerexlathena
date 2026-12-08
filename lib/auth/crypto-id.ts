import { createHash, randomBytes } from "node:crypto";

export function newId(prefix = ""): string {
  const id = randomBytes(16).toString("hex");
  return prefix ? `${prefix}_${id}` : id;
}

export function sha256Hex(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

export function emailIndexKey(email: string): string {
  return `users/by-email/${sha256Hex(email.trim().toLowerCase())}.json`;
}
