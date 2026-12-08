import { readFileSync } from "node:fs";
import { submitApplication } from "../lib/applications/submit";
import {
  findUserIdByEmail,
  registerUser,
} from "../lib/auth/users";
import { getObjectStore, tmpUploadKey } from "../lib/storage";
import { PRIVACY_POLICY_VERSION } from "../lib/schemas/application";

process.env.CAREERS_STORAGE_MODE = process.env.CAREERS_STORAGE_MODE ?? "local";
process.env.COMPANY_WEBHOOK_URL =
  process.env.COMPANY_WEBHOOK_URL ?? "http://127.0.0.1:9090/webhook";
process.env.COMPANY_WEBHOOK_SECRET =
  process.env.COMPANY_WEBHOOK_SECRET ?? "pYksbF03eE-rPrQTuBzzK_sFQP59ljSVMKcUGiB6lwk";

async function main() {
  const job = JSON.parse(
    readFileSync("public/jobs/fullstack-engineer-mumbai.json", "utf8"),
  ) as { id: string; slug: string; title: string };
  const email = `apply.smoke.${Date.now()}@example.com`;
  let userId = await findUserIdByEmail(email);
  if (!userId) {
    const acc = await registerUser({
      email,
      password: "Candidate!234",
      name: "Ada Lovelace",
    });
    userId = acc.userId;
  }

  const pdf = Buffer.from(
    "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n",
  );
  const store = getObjectStore();
  const uploadId = `upl_${Date.now()}`;
  const fileName = "resume.pdf";
  await store.putPrivate(
    tmpUploadKey(uploadId, fileName),
    pdf,
    "application/pdf",
  );

  const result = await submitApplication(
    {
      jobId: job.id,
      jobSlug: job.slug,
      jobTitle: job.title,
      basics: {
        resume: {
          uploadId,
          fileName,
          mimeType: "application/pdf",
          kind: "resume",
          size: pdf.length,
        },
        firstName: "Ada",
        lastName: "Lovelace",
        email,
        mobileCountry: "IN",
        mobileNational: "9876543210",
        mobileE164: "+919876543210",
        currentLocation: "Mumbai, India",
      },
      experience: {
        level: "experienced",
        totalYears: 4,
        totalMonths: 0,
        currentCompany: "Demo Co",
        currentDesignation: "Engineer",
        currentCtc: "18",
        expectedCtc: "24",
        ctcCurrency: "INR",
        noticePeriod: "30",
        history: [
          {
            company: "Demo Co",
            title: "Engineer",
            from: "2022-01",
            to: "",
            isPresent: true,
            location: "Mumbai",
            description: "Built things",
          },
        ],
      },
      education: {
        highestQualification: "B.Tech",
        education: [
          {
            degree: "B.Tech",
            specialization: "CS",
            institution: "Demo U",
            year: 2020,
          },
        ],
        certifications: [],
      },
      skills: {
        skills: ["TypeScript", "React"],
        languages: ["English"],
        linkedinUrl: "",
        githubUrl: "",
        portfolioUrl: "",
      },
      questions: {
        answers: [{ questionId: "work_auth", value: true }],
        workAuthorized: true as const,
        willingToRelocate: true,
        preferredWorkMode: "hybrid" as const,
      },
      documents: { coverLetterText: "Hello", otherFiles: [] },
      preferences: {
        howDidYouHear: "linkedin",
        referralId: "",
        jobAlertEmail: false,
        jobAlertPush: false,
        aiScreeningOptOut: false,
        privacyConsent: {
          accepted: true as const,
          policyVersion: PRIVACY_POLICY_VERSION,
          timestamp: new Date().toISOString(),
        },
        accommodationRequest: "",
        impersonationAck: true as const,
      },
    },
    { userId },
  );
  console.log(JSON.stringify(result));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
