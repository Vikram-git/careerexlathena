export type ChromeMode = "standalone" | "embedded";

type EnvLike = Record<string, string | undefined>;

/**
 * CHROME_MODE=standalone|embedded
 * - standalone: render EXL-faithful header/footer chrome
 * - embedded: host site supplies header/footer; module renders main only
 */
export function getChromeMode(env: EnvLike = process.env): ChromeMode {
  const raw = (env.CHROME_MODE ?? "standalone").toLowerCase().trim();
  return raw === "embedded" ? "embedded" : "standalone";
}

export function isEmbedded(env?: EnvLike): boolean {
  return getChromeMode(env) === "embedded";
}
