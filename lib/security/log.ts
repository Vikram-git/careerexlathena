/**
 * Safe logger — never print emails, phones, names, tokens, or raw bodies.
 */
const SENSITIVE =
  /(email|phone|mobile|token|password|authorization|cookie|p256dh|auth|name|resume)/i;

export function safeLog(
  level: "info" | "warn" | "error",
  event: string,
  meta?: Record<string, unknown>,
): void {
  const cleaned: Record<string, unknown> = {};
  if (meta) {
    for (const [k, v] of Object.entries(meta)) {
      if (SENSITIVE.test(k)) {
        cleaned[k] = "[redacted]";
        continue;
      }
      if (typeof v === "string" && v.includes("@") && v.includes(".")) {
        cleaned[k] = "[redacted]";
        continue;
      }
      cleaned[k] = v;
    }
  }
  const line = { event, ...cleaned, at: new Date().toISOString() };
  if (level === "error") console.error(JSON.stringify(line));
  else if (level === "warn") console.warn(JSON.stringify(line));
  else console.info(JSON.stringify(line));
}
