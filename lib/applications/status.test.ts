import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import { PRIVACY_POLICY_VERSION } from "@/lib/schemas/application";
import {
  getObjectStore,
  resetObjectStoreForTests,
  tmpUploadKey,
} from "@/lib/storage";
import { submitApplication } from "./submit";

vi.mock("@/lib/push/sender", () => ({
  sendPushToTopic: vi.fn().mockResolvedValue({ sent: 0, removed: 0, failed: 0 }),
}));

vi.mock("@/lib/push/email-fallback", () => ({
  sendStatusEmail: vi.fn().mockResolvedValue(true),
}));

function payload() {
  return {
    jobId: "ATH-JOB-0001",
    jobSlug: "knowledge-graph-engineer-chennai",
    basics: {
      resume: {
        uploadId: "up-status",
        fileName: "resume.pdf",
        mimeType: "application/pdf",
        size: 100,
        kind: "resume" as const,
      },
      firstName: "Ada",
      lastName: "Lovelace",
      email: "status-test@example.com",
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

describe("updateApplicationStatus", () => {
  beforeEach(async () => {
    process.env.CAREERS_STORAGE_MODE = "local";
    resetObjectStoreForTests();
    await fs.rm(path.join(process.cwd(), ".data", "careers"), {
      recursive: true,
      force: true,
    });
    const store = getObjectStore();
    await store.putPrivate(
      tmpUploadKey("up-status", "resume.pdf"),
      Buffer.from("%PDF-1.4 test"),
      "application/pdf",
    );
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("updates status and triggers push + email fallback", async () => {
    const submitted = await submitApplication(payload());
    const { updateApplicationStatus } = await import("./status");
    const { sendPushToTopic } = await import("@/lib/push/sender");
    const { sendStatusEmail } = await import("@/lib/push/email-fallback");

    const result = await updateApplicationStatus({
      applicationId: submitted.applicationId,
      status: "under_review",
      note: "Recruiter started review",
    });

    expect(result.ok).toBe(true);
    expect(sendPushToTopic).toHaveBeenCalledWith(
      `application/${submitted.applicationId}`,
      expect.objectContaining({ title: "Application update" }),
    );
    expect(sendStatusEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "status-test@example.com",
        status: "under_review",
        applicationId: submitted.applicationId,
      }),
    );
  });
});
