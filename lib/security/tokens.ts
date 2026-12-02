import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export function getHmacSecret(env: NodeJS.ProcessEnv = process.env): string {
  const secret = env.APPLICATION_TOKEN_HMAC_SECRET;
  if (secret && secret.length >= 16) return secret;
  // Require a real secret for durable production stores (S3 / Blob).
  // Inline resolve to avoid circular imports with storage/config.
  const mode =
    env.CAREERS_STORAGE_MODE ??
    (env.BLOB_READ_WRITE_TOKEN && (env.VERCEL === "1" || env.VERCEL_ENV)
      ? "blob"
      : "local");
  if (
    env.NODE_ENV === "production" &&
    (mode === "s3" || mode === "blob") &&
    !(secret && secret.length >= 16)
  ) {
    throw new Error("APPLICATION_TOKEN_HMAC_SECRET is required in production");
  }
  return "exlc-dev-hmac-secret-change-me";
}

export function hashToken(token: string, secret = getHmacSecret()): string {
  return createHmac("sha256", secret).update(token).digest("hex");
}

export function mintTrackingToken(secret = getHmacSecret()): {
  token: string;
  tokenHash: string;
} {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashToken(token, secret) };
}

export function verifyTrackingToken(
  token: string,
  storedHash: string,
  secret = getHmacSecret(),
): boolean {
  const a = Buffer.from(hashToken(token, secret), "hex");
  const b = Buffer.from(storedHash, "hex");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function sha256Hex(input: string): string {
  return createHmac("sha256", "exlc-dedupe")
    .update(input)
    .digest("hex");
}
