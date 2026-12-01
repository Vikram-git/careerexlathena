export type VapidConfig = {
  publicKey: string;
  privateKey: string;
  subject: string;
};

export function getVapidConfig(
  env: NodeJS.ProcessEnv = process.env,
): VapidConfig | null {
  const publicKey = env.VAPID_PUBLIC_KEY ?? env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = env.VAPID_PRIVATE_KEY;
  const subject = env.VAPID_SUBJECT ?? "mailto:careers-noreply@example.com";
  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey, subject };
}
