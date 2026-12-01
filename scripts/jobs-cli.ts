/**
 * Jobs CLI — Git is source of truth for job JSON files under jobs/.
 * publish: Zod-validate → upload public bucket → rebuild index → invalidate CDN
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CloudFrontClient,
  CreateInvalidationCommand,
} from "@aws-sdk/client-cloudfront";
import { jobIndexSchema, jobSchema, type Job, type JobIndexItem } from "../lib/jobs/types";
import { getObjectStore, getStorageConfig, publicIndexKey, publicJobKey } from "../lib/storage";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const JOBS_DIR = path.join(ROOT, "jobs");

async function readJobFile(file: string): Promise<Job> {
  const abs = path.isAbsolute(file) ? file : path.resolve(process.cwd(), file);
  const raw = JSON.parse(await fs.readFile(abs, "utf8"));
  return jobSchema.parse(raw);
}

function toIndexItem(job: Job): JobIndexItem {
  const {
    descriptionHtml: _d,
    responsibilities: _r,
    requirements: _q,
    screeningQuestions: _s,
    ...item
  } = job;
  return item;
}

async function rebuildIndexFromDisk(): Promise<JobIndexItem[]> {
  const files = (await fs.readdir(JOBS_DIR)).filter(
    (f) => f.endsWith(".json") && f !== "index.json",
  );
  const jobs: JobIndexItem[] = [];
  for (const f of files) {
    try {
      const job = await readJobFile(path.join(JOBS_DIR, f));
      if (job.status === "open") jobs.push(toIndexItem(job));
    } catch (e) {
      console.warn(`Skipping ${f}:`, e instanceof Error ? e.message : e);
    }
  }
  jobs.sort((a, b) => Date.parse(b.postedAt) - Date.parse(a.postedAt));
  return jobs;
}

async function writeIndex(jobs: JobIndexItem[]) {
  const index = {
    updatedAt: new Date().toISOString(),
    jobs,
  };
  jobIndexSchema.parse(index);
  const body = JSON.stringify(index, null, 2);
  await fs.writeFile(path.join(JOBS_DIR, "index.json"), body, "utf8");
  await fs.mkdir(path.join(ROOT, "public", "jobs"), { recursive: true });
  await fs.writeFile(path.join(ROOT, "public", "jobs", "index.json"), body, "utf8");
  const store = getObjectStore();
  await store.putPublic(publicIndexKey(), body, "application/json");
  return index;
}

async function invalidateCdn(paths: string[]) {
  const cfg = getStorageConfig();
  const distId = cfg.CAREERS_CLOUDFRONT_DISTRIBUTION_ID;
  if (!distId || cfg.CAREERS_STORAGE_MODE !== "s3") {
    console.log("CDN invalidation skipped (no distribution id or local mode)");
    return;
  }
  const client = new CloudFrontClient({ region: cfg.AWS_REGION });
  await client.send(
    new CreateInvalidationCommand({
      DistributionId: distId,
      InvalidationBatch: {
        CallerReference: `jobs-${Date.now()}`,
        Paths: { Quantity: paths.length, Items: paths },
      },
    }),
  );
  console.log("Invalidated", paths.join(", "));
}

async function publish(file: string) {
  const job = await readJobFile(file);
  const outPath = path.join(JOBS_DIR, `${job.slug}.json`);
  await fs.writeFile(outPath, JSON.stringify(job, null, 2), "utf8");
  await fs.mkdir(path.join(ROOT, "public", "jobs"), { recursive: true });
  await fs.writeFile(
    path.join(ROOT, "public", "jobs", `${job.slug}.json`),
    JSON.stringify(job, null, 2),
    "utf8",
  );

  const store = getObjectStore();
  await store.putPublic(
    publicJobKey(job.slug),
    JSON.stringify(job),
    "application/json",
  );

  const jobs = await rebuildIndexFromDisk();
  await writeIndex(jobs);

  await invalidateCdn([
    "/jobs/index.json",
    `/jobs/${job.slug}.json`,
  ]);

  // Audit marker (S3 ObjectCreated on public job JSON also triggers Lambda sender)
  await store.putPrivate(
    `audit/${new Date().toISOString().slice(0, 10)}/job-publish-${job.slug}.json`,
    JSON.stringify({
      type: "job.published",
      slug: job.slug,
      jobId: job.id,
      at: new Date().toISOString(),
    }),
    "application/json",
  );

  // Local / Next path: notify subscribers immediately (Lambda covers S3 mode)
  try {
    const { notifyJobPublished } = await import("../lib/push/sender");
    await notifyJobPublished({
      slug: job.slug,
      title: job.title,
      countryCode: job.countryCode,
      department: job.department,
    });
  } catch (e) {
    console.warn(
      "Push notify skipped:",
      e instanceof Error ? e.message : e,
    );
  }

  console.log(`Published ${job.slug} (${job.id}) — index size ${jobs.length}`);
}

async function closeJob(slug: string) {
  const file = path.join(JOBS_DIR, `${slug}.json`);
  const job = await readJobFile(file);
  job.status = "closed";
  await fs.writeFile(file, JSON.stringify(job, null, 2), "utf8");
  const store = getObjectStore();
  await store.putPublic(publicJobKey(slug), JSON.stringify(job), "application/json");
  const jobs = await rebuildIndexFromDisk();
  await writeIndex(jobs);
  await invalidateCdn(["/jobs/index.json", `/jobs/${slug}.json`]);
  console.log(`Closed ${slug}`);
}

async function listJobs() {
  const indexPath = path.join(JOBS_DIR, "index.json");
  const raw = JSON.parse(await fs.readFile(indexPath, "utf8"));
  const index = jobIndexSchema.parse(raw);
  for (const j of index.jobs) {
    console.log(
      `${j.status}\t${j.countryCode}\t${j.slug}\t${j.title}\t${j.postedAt}`,
    );
  }
  console.log(`\n${index.jobs.length} open jobs (updated ${index.updatedAt})`);
}

async function main() {
  const [cmd, arg] = process.argv.slice(2);
  if (!cmd || cmd === "help" || cmd === "--help") {
    console.log(`Usage:
  pnpm job:publish <file.json>
  pnpm job:close <slug>
  pnpm job:list`);
    process.exit(0);
  }
  if (cmd === "publish") {
    if (!arg) throw new Error("file required");
    await publish(arg);
    return;
  }
  if (cmd === "close") {
    if (!arg) throw new Error("slug required");
    await closeJob(arg);
    return;
  }
  if (cmd === "list") {
    await listJobs();
    return;
  }
  console.error(`Unknown command: ${cmd}`);
  process.exit(1);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
