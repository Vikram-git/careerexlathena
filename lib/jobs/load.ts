import { promises as fs } from "node:fs";
import path from "node:path";
import {
  jobIndexSchema,
  jobSchema,
  type Job,
  type JobIndex,
  type JobIndexItem,
} from "./types";

const ROOT = process.cwd();

async function readJson<T>(filePath: string): Promise<T> {
  const raw = await fs.readFile(filePath, "utf8");
  return JSON.parse(raw) as T;
}

export async function loadJobIndex(): Promise<JobIndex> {
  const candidates = [
    path.join(ROOT, "jobs", "index.json"),
    path.join(ROOT, "public", "jobs", "index.json"),
  ];
  for (const file of candidates) {
    try {
      const data = await readJson<unknown>(file);
      return jobIndexSchema.parse(data);
    } catch {
      /* try next */
    }
  }
  throw new Error("jobs/index.json not found");
}

export async function loadJobBySlug(slug: string): Promise<Job | null> {
  const candidates = [
    path.join(ROOT, "jobs", `${slug}.json`),
    path.join(ROOT, "public", "jobs", `${slug}.json`),
  ];
  for (const file of candidates) {
    try {
      const data = await readJson<unknown>(file);
      return jobSchema.parse(data);
    } catch {
      /* try next */
    }
  }
  return null;
}

export async function loadTaxonomy() {
  const file = path.join(ROOT, "public", "meta", "taxonomy.json");
  return readJson<{
    departments: string[];
    employmentTypes: Array<{ id: string; label: string }>;
    workModes: Array<{ id: string; label: string }>;
    skills: string[];
    regions: Array<{
      id: string;
      label: string;
      countries: Array<{ code: string; name: string }>;
    }>;
  }>(file);
}

export type { JobIndexItem };
