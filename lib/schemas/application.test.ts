import { describe, expect, it } from "vitest";
import {
  PRIVACY_POLICY_VERSION,
  applicationBasicsSchema,
  applicationDraftSchema,
  applicationPreferencesSchema,
  applicationSubmitSchema,
} from "./application";

describe("application schemas", () => {
  const resume = {
    uploadId: "local_1",
    fileName: "resume.pdf",
    mimeType: "application/pdf",
    size: 12000,
    kind: "resume" as const,
  };

  it("validates basics", () => {
    const parsed = applicationBasicsSchema.safeParse({
      resume,
      firstName: "Ada",
      lastName: "Lovelace",
      email: "ada@example.com",
      mobileCountry: "US",
      mobileNational: "4155552671",
      mobileE164: "+14155552671",
      currentLocation: "New York, NY",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects invalid email", () => {
    const parsed = applicationBasicsSchema.safeParse({
      resume,
      firstName: "Ada",
      lastName: "Lovelace",
      email: "not-an-email",
      mobileCountry: "US",
      mobileNational: "4155552671",
      mobileE164: "+14155552671",
      currentLocation: "New York, NY",
    });
    expect(parsed.success).toBe(false);
  });

  it("accepts draft with AI opt-out", () => {
    const parsed = applicationDraftSchema.parse({
      jobId: "job_1",
      jobSlug: "engineer",
      step: 1,
      updatedAt: new Date().toISOString(),
      preferences: { aiScreeningOptOut: true },
    });
    expect(parsed.preferences?.aiScreeningOptOut).toBe(true);
  });

  it("requires privacy consent and impersonation ack", () => {
    const bad = applicationPreferencesSchema.safeParse({
      howDidYouHear: "linkedin",
      jobAlertEmail: false,
      jobAlertPush: false,
      aiScreeningOptOut: false,
      privacyConsent: {
        accepted: false,
        policyVersion: PRIVACY_POLICY_VERSION,
        timestamp: new Date().toISOString(),
      },
      impersonationAck: false,
    });
    expect(bad.success).toBe(false);

    const good = applicationPreferencesSchema.safeParse({
      howDidYouHear: "linkedin",
      jobAlertEmail: false,
      jobAlertPush: false,
      aiScreeningOptOut: true,
      privacyConsent: {
        accepted: true,
        policyVersion: PRIVACY_POLICY_VERSION,
        timestamp: new Date().toISOString(),
      },
      impersonationAck: true,
    });
    expect(good.success).toBe(true);
  });

  it("submit schema requires full payload", () => {
    const parsed = applicationSubmitSchema.safeParse({
      jobId: "1",
      jobSlug: "x",
      basics: {
        resume,
        firstName: "Ada",
        lastName: "Lovelace",
        email: "ada@example.com",
        mobileCountry: "US",
        mobileNational: "4155552671",
        mobileE164: "+14155552671",
        currentLocation: "NY",
      },
      experience: { level: "fresher", totalYears: 0, totalMonths: 0, history: [] },
      education: {
        highestQualification: "BSc",
        education: [
          {
            degree: "BSc",
            institution: "Uni",
            year: 2020,
          },
        ],
        certifications: [],
      },
      skills: { skills: ["Python"], languages: [], linkedinUrl: "", githubUrl: "", portfolioUrl: "" },
      questions: { answers: [], workAuthorized: true },
      documents: { otherFiles: [] },
      preferences: {
        howDidYouHear: "referral",
        jobAlertEmail: false,
        jobAlertPush: false,
        aiScreeningOptOut: false,
        privacyConsent: {
          accepted: true,
          policyVersion: PRIVACY_POLICY_VERSION,
          timestamp: new Date().toISOString(),
        },
        impersonationAck: true,
      },
    });
    expect(parsed.success).toBe(true);
  });
});
