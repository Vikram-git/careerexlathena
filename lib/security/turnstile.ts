/**
 * Cloudflare Turnstile verification (optional).
 * When TURNSTILE_SECRET_KEY is unset, checks are skipped (local/dev).
 */

export function turnstileConfigured(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return Boolean(env.TURNSTILE_SECRET_KEY);
}

export async function verifyTurnstileToken(
  token: string | null | undefined,
  remoteip?: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return { ok: true };
  if (!token) return { ok: false, error: "Captcha required" };

  const body = new URLSearchParams();
  body.set("secret", secret);
  body.set("response", token);
  if (remoteip) body.set("remoteip", remoteip);

  try {
    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      { method: "POST", body },
    );
    const json = (await res.json()) as { success?: boolean };
    if (!json.success) return { ok: false, error: "Captcha failed" };
    return { ok: true };
  } catch {
    return { ok: false, error: "Captcha verification unavailable" };
  }
}
