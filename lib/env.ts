import { z } from "zod";

const envSchema = z.object({
  CHROME_MODE: z.enum(["standalone", "embedded"]).default("standalone"),
  NEXT_PUBLIC_CHROME_MODE: z
    .enum(["standalone", "embedded"])
    .optional(),
  NEXT_PUBLIC_SITE_ORIGIN: z.string().url().optional(),
  NEXT_PUBLIC_CAREERS_BASE: z.string().default("/careers"),
  FEATURE_RESUME_PARSE: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  CAREERS_STORAGE_MODE: z.enum(["local", "s3", "blob"]).default("local"),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
});

export type AppEnv = z.infer<typeof envSchema>;

export function getEnv(
  source: NodeJS.ProcessEnv = process.env,
): AppEnv {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(
      `Invalid environment: ${parsed.error.issues.map((i) => i.message).join("; ")}`,
    );
  }
  return parsed.data;
}
