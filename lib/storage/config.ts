import { z } from "zod";

const storageEnvSchema = z.object({
  CAREERS_STORAGE_MODE: z.enum(["s3", "local"]).default("local"),
  AWS_REGION: z.string().default("us-east-1"),
  CAREERS_PUBLIC_BUCKET: z.string().optional(),
  CAREERS_PRIVATE_BUCKET: z.string().optional(),
  CAREERS_CLOUDFRONT_DISTRIBUTION_ID: z.string().optional(),
  CAREERS_FROM_EMAIL: z.string().email().optional(),
  NEXT_PUBLIC_SITE_ORIGIN: z.string().optional(),
  APPLICATION_RETENTION_MONTHS: z.coerce.number().int().min(1).default(24),
});

export type StorageConfig = z.infer<typeof storageEnvSchema> & {
  siteOrigin: string;
};

export function getStorageConfig(
  env: NodeJS.ProcessEnv = process.env,
): StorageConfig {
  const parsed = storageEnvSchema.parse(env);
  if (parsed.CAREERS_STORAGE_MODE === "s3") {
    if (!parsed.CAREERS_PUBLIC_BUCKET || !parsed.CAREERS_PRIVATE_BUCKET) {
      throw new Error(
        "CAREERS_PUBLIC_BUCKET and CAREERS_PRIVATE_BUCKET required when CAREERS_STORAGE_MODE=s3",
      );
    }
  }
  return {
    ...parsed,
    siteOrigin: parsed.NEXT_PUBLIC_SITE_ORIGIN ?? "http://localhost:3000",
  };
}
