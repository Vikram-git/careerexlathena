/**
 * Recruiter export v1 — CSV of applications for a job with short-lived file links.
 * Usage: pnpm apps:export --job <id> --format csv
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { getObjectStore } from "../lib/storage";

function argValue(flag: string): string | undefined {
  const argv = process.argv.slice(2);
  const i = argv.indexOf(flag);
  if (i >= 0) return argv[i + 1];
  const long = argv.find((a) => a.startsWith(`${flag}=`));
  return long?.split("=")[1];
}

function csvEscape(v: string): string {
  if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

async function main() {
  const jobId = argValue("--job");
  const format = argValue("--format") ?? "csv";
  if (!jobId) {
    console.error("Usage: pnpm apps:export --job <id> --format csv");
    process.exit(1);
  }
  if (format !== "csv") {
    console.error("Only csv format is supported in v1");
    process.exit(1);
  }

  const store = getObjectStore();
  const keys = await store.listPrivatePrefix(`applications/${jobId}/`);
  const appKeys = keys.filter((k) => k.endsWith("/application.json"));

  const rows: string[][] = [
    [
      "applicationId",
      "submittedAt",
      "email",
      "name",
      "mobile",
      "location",
      "aiOptOut",
      "status",
      "fileLinks",
    ],
  ];

  for (const key of appKeys) {
    const obj = await store.getPrivate(key);
    if (!obj) continue;
    const app = JSON.parse(obj.body.toString("utf8")) as {
      applicationId: string;
      createdAt: string;
      aiScreeningOptOut?: boolean;
      candidate: {
        email: string;
        firstName: string;
        lastName: string;
        mobileE164: string;
        currentLocation: string;
      };
      documents?: { files?: Array<{ key: string; fileName: string }> };
    };
    const prefix = key.replace(/application\.json$/, "");
    const statusObj = await store.getPrivate(`${prefix}status.json`);
    const status = statusObj
      ? (JSON.parse(statusObj.body.toString("utf8")) as { status?: string }).status
      : "";

    const links: string[] = [];
    for (const f of app.documents?.files ?? []) {
      const url = await store.getPresignedGetUrl(f.key, 3600);
      links.push(`${f.fileName}=${url}`);
    }

    rows.push([
      app.applicationId,
      app.createdAt,
      app.candidate.email,
      `${app.candidate.firstName} ${app.candidate.lastName}`,
      app.candidate.mobileE164,
      app.candidate.currentLocation,
      String(Boolean(app.aiScreeningOptOut)),
      status ?? "",
      links.join(" | "),
    ]);
  }

  const csv = rows.map((r) => r.map(csvEscape).join(",")).join("\n");
  const outDir = path.join(process.cwd(), ".data", "exports");
  await fs.mkdir(outDir, { recursive: true });
  const outFile = path.join(outDir, `apps-${jobId}-${Date.now()}.csv`);
  await fs.writeFile(outFile, csv, "utf8");
  console.log(`Wrote ${appKeys.length} rows → ${outFile}`);
  console.log(
    "Presigned file links expire in 1 hour. See docs/ATHENA.md for SQL reporting.",
  );
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
