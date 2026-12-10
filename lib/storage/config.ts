import { z } from "zod";

const storageEnvSchema = z.object({
  CAREERS_STORAGE_MODE: z.enum(["s3", "local", "blob"]).default("local"),
  AWS_REGION: z.string().default("us-east-1"),
  CAREERS_PUBLIC_BUCKET: z.string().optional(),
  CAREERS_PRIVATE_BUCKET: z.string().optional(),
  CAREERS_CLOUDFRONT_DISTRIBUTION_ID: z.string().optional(),
  // Plain address or "Name <addr@domain>" — validated loosely so display names don't break storage boot
  CAREERS_FROM_EMAIL: z
    .string()
    .optional()
    .refine(
      (v) =>
        !v ||
        z.string().email().safeParse(v).success ||
        /<[^>]+@[^>]+>/.test(v),
      { message: "Invalid CAREERS_FROM_EMAIL" },
    ),
  NEXT_PUBLIC_SITE_ORIGIN: z.string().optional(),
  APPLICATION_RETENTION_MONTHS: z.coerce.number().int().min(1).default(24),
  BLOB_READ_WRITE_TOKEN: z.string().optional(),
});

export type StorageConfig = z.infer<typeof storageEnvSchema> & {
  siteOrigin: string;
};

export function resolveStorageMode(
  env: NodeJS.ProcessEnv = process.env,
): "s3" | "local" | "blob" {
  const explicit = env.CAREERS_STORAGE_MODE;
  if (explicit === "s3" || explicit === "blob" || explicit === "local") {
    return explicit;
  }
  // On Vercel, prefer durable Blob when the store token is linked.
  if (env.BLOB_READ_WRITE_TOKEN && (env.VERCEL === "1" || env.VERCEL_ENV)) {
    return "blob";
  }
  return "local";
}

export function getStorageConfig(
  env: NodeJS.ProcessEnv = process.env,
): StorageConfig {
  const mode = resolveStorageMode(env);
  const parsed = storageEnvSchema.parse({
    ...env,
    CAREERS_STORAGE_MODE: mode,
  });
  if (parsed.CAREERS_STORAGE_MODE === "s3") {
    if (!parsed.CAREERS_PUBLIC_BUCKET || !parsed.CAREERS_PRIVATE_BUCKET) {
      throw new Error(
        "CAREERS_PUBLIC_BUCKET and CAREERS_PRIVATE_BUCKET required when CAREERS_STORAGE_MODE=s3",
      );
    }
  }
  if (parsed.CAREERS_STORAGE_MODE === "blob" && !parsed.BLOB_READ_WRITE_TOKEN) {
    throw new Error(
      "BLOB_READ_WRITE_TOKEN required when CAREERS_STORAGE_MODE=blob",
    );
  }
  return {
    ...parsed,
    siteOrigin: parsed.NEXT_PUBLIC_SITE_ORIGIN ?? "http://localhost:3000",
  };
}
