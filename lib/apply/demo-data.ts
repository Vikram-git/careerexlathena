import type { Job } from "@/lib/jobs/types";
import {
  PRIVACY_POLICY_VERSION,
  type ApplicationDraft,
  type LocalFileMeta,
} from "@/lib/schemas/application";

/** Minimal valid PDF for demo resume upload. */
export function demoResumeFile(): File {
  const bytes = Uint8Array.from(
    `%PDF-1.1
1 0 obj<<>>endobj
2 0 obj<< /Length 44 >>stream
BT /F1 12 Tf 100 700 Td (Demo Resume) Tj ET
endstream
endobj
3 0 obj<< /Type /Page /Parent 4 0 R /Contents 2 0 R >>endobj
4 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 /MediaBox [0 0 612 792] >>endobj
5 0 obj<< /Type /Catalog /Pages 4 0 R >>endobj
xref
0 6
trailer<< /Size 6 /Root 5 0 R >>
startxref
0
%%EOF
`
      .split("")
      .map((c) => c.charCodeAt(0)),
  );
  return new File([bytes], "demo-resume.pdf", { type: "application/pdf" });
}

/**
 * Dummy payload for all apply steps (1–8).
 * Pass an uploaded resume meta so step 1 validates.
 */
export function buildDemoDraft(
  job: Job,
  resume: LocalFileMeta,
  aiOptOut = false,
): ApplicationDraft {
  const stamp = Date.now().toString(36);
  const answers = (job.screeningQuestions ?? []).map((q) => {
    if (q.type === "yesno") {
      return { questionId: q.id, value: true };
    }
    if (q.type === "number") {
      return { questionId: q.id, value: 4 };
    }
    if (q.type === "single" && q.options?.length) {
      return {
        questionId: q.id,
        value: q.options.includes("30 days") ? "30 days" : q.options[0]!,
      };
    }
    if (q.type === "multi" && q.options?.length) {
      return { questionId: q.id, value: [q.options[0]!] };
    }
    return { questionId: q.id, value: "Demo answer" };
  });

  const intern =
    job.employmentType === "internship" || (job.experienceMaxYears ?? 99) <= 1;

  return {
    version: 1,
    jobId: job.id,
    jobSlug: job.slug,
    jobTitle: job.title,
    step: 1,
    updatedAt: new Date().toISOString(),
    basics: {
      resume,
      firstName: "Ada",
      lastName: "Lovelace",
      email: `demo.ada.${stamp}@example.com`,
      mobileCountry: "IN",
      mobileNational: "9876543210",
      mobileE164: "+919876543210",
      currentLocation: `${job.location}, ${job.country}`,
    },
    experience: intern
      ? {
          level: "fresher",
          totalYears: 0,
          totalMonths: 0,
          currentCompany: "",
          currentDesignation: "",
          currentCtc: "",
          expectedCtc: "3",
          ctcCurrency: "INR",
          noticePeriod: "immediate" as const,
          history: [],
        }
      : {
          level: "experienced",
          totalYears: 4,
          totalMonths: 6,
          currentCompany: "Demo Supply Co",
          currentDesignation: "Software Engineer",
          currentCtc: "18",
          expectedCtc: "24",
          ctcCurrency: "INR",
          noticePeriod: "30" as const,
          history: [
            {
              company: "Demo Supply Co",
              title: "Software Engineer",
              from: "2022-01",
              to: "",
              isPresent: true,
              location: job.location,
              description:
                "Built APIs and knowledge-graph integrations for planners.",
            },
            {
              company: "Orbit Logistics",
              title: "Junior Developer",
              from: "2020-06",
              to: "2021-12",
              isPresent: false,
              location: "Remote",
              description: "Worked on inventory and tracking tooling.",
            },
          ],
        },
    education: {
      highestQualification: intern
        ? "B.Tech Computer Science (pursuing)"
        : "B.Tech Computer Science",
      education: [
        {
          degree: "B.Tech Computer Science",
          specialization: intern ? "Analytics" : "Information Systems",
          institution: "Demo Institute of Technology",
          year: intern ? 2027 : 2020,
          grade: "8.4 CGPA",
        },
      ],
      certifications: intern
        ? [
            {
              name: "Google Data Analytics",
              issuer: "Coursera",
              year: 2025,
            },
          ]
        : [
            {
              name: "AWS Cloud Practitioner",
              issuer: "Amazon Web Services",
              year: 2023,
            },
          ],
    },
    skills: {
      skills: [
        ...(job.skills?.slice(0, 4) ?? []),
        "Python",
        "SQL",
        "Excel",
        ...(intern ? ["Tableau"] : ["TypeScript", "System Design"]),
      ].filter((v, i, a) => a.indexOf(v) === i),
      languages: ["English", "Tamil"],
      linkedinUrl: "https://www.linkedin.com/in/demo-ada-lovelace",
      githubUrl: "https://github.com/demo-ada",
      portfolioUrl: "",
    },
    questions: {
      answers,
      workAuthorized: true,
      willingToRelocate: true,
      preferredWorkMode: job.workMode === "remote" ? "remote" : "hybrid",
    },
    documents: {
      coverLetterText: intern
        ? "I am applying for the ExlAthena supply-chain analytics internship. Through coursework in Python, SQL, and operations analytics, I am eager to help turn ERP/MES history into graph-ready insights for planning teams."
        : "I am excited to apply for this ExlAthena role. My background spans supply-chain systems and full-stack product engineering, and I would welcome the chance to contribute to your knowledge graph platform.",
      otherFiles: [],
    },
    preferences: {
      howDidYouHear: "linkedin",
      referralId: "",
      jobAlertEmail: true,
      jobAlertPush: false,
      aiScreeningOptOut: aiOptOut,
      privacyConsent: {
        accepted: true,
        policyVersion: PRIVACY_POLICY_VERSION,
        timestamp: new Date().toISOString(),
      },
      impersonationAck: true,
      accommodationRequest: "",
    },
  };
}
