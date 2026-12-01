import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import { PRIVACY_POLICY_VERSION } from "@/lib/schemas/application";
import { resetObjectStoreForTests, getObjectStore, tmpUploadKey } from "@/lib/storage";
import {
  ApplicationConflictError,
  submitApplication,
} from "./submit";

function payload(email = "ada@example.com") {
  return {
    jobId: "ATH-JOB-0001",
    jobSlug: "knowledge-graph-engineer-chennai",
    basics: {
      resume: {
        uploadId: "up1",
        fileName: "resume.pdf",
        mimeType: "application/pdf",
        size: 100,
        kind: "resume" as const,
      },
      firstName: "Ada",
      lastName: "Lovelace",
      email,
      mobileCountry: "US",
      mobileNational: "4155552671",
      mobileE164: "+14155552671",
      currentLocation: "NY",
    },
    experience: {
      level: "fresher" as const,
      totalYears: 0,
      totalMonths: 0,
      history: [],
    },
    education: {
      highestQualification: "BSc",
      education: [{ degree: "BSc", institution: "Uni", year: 2020 }],
      certifications: [],
    },
    skills: {
      skills: ["Python"],
      languages: [],
      linkedinUrl: "",
      githubUrl: "",
      portfolioUrl: "",
    },
    questions: { answers: [], workAuthorized: true },
    documents: { otherFiles: [] },
    preferences: {
      howDidYouHear: "linkedin",
      jobAlertEmail: false,
      jobAlertPush: false,
      aiScreeningOptOut: true,
      privacyConsent: {
        accepted: true as const,
        policyVersion: PRIVACY_POLICY_VERSION,
        timestamp: new Date().toISOString(),
      },
      impersonationAck: true as const,
    },
  };
}

describe("submitApplication local store", () => {
  beforeEach(async () => {
    process.env.CAREERS_STORAGE_MODE = "local";
    resetObjectStoreForTests();
    await fs.rm(path.join(process.cwd(), ".data", "careers"), {
      recursive: true,
      force: true,
    });
    const store = getObjectStore();
    const pdf = Buffer.from("%PDF-1.4 test");
    await store.putPrivate(
      tmpUploadKey("up1", "resume.pdf"),
      pdf,
      "application/pdf",
    );
  });

  afterEach(() => {
    resetObjectStoreForTests();
  });

  it("writes application + status + dedupe", async () => {
    const result = await submitApplication(payload());
    expect(result.applicationId).toMatch(/^EXL-\d{4}-/);
    expect(result.trackingToken.length).toBeGreaterThan(10);

    await expect(submitApplication(payload())).rejects.toBeInstanceOf(
      ApplicationConflictError,
    );
  });
});
