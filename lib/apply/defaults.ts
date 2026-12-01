import {
  PRIVACY_POLICY_VERSION,
  type ApplicationDraft,
} from "@/lib/schemas/application";

export function emptyDraft(
  jobId: string,
  jobSlug: string,
  jobTitle: string,
  aiOptOut: boolean,
): ApplicationDraft {
  const draft: ApplicationDraft = {
    version: 1,
    jobId,
    jobSlug,
    jobTitle,
    step: 1,
    updatedAt: new Date().toISOString(),
    basics: {
      mobileCountry: "US",
      mobileNational: "",
      firstName: "",
      lastName: "",
      email: "",
      currentLocation: "",
    },
    experience: {
      level: "experienced",
      totalYears: 0,
      totalMonths: 0,
      ctcCurrency: "USD",
      history: [],
    },
    education: {
      highestQualification: "",
      education: [],
      certifications: [],
    },
    skills: {
      skills: [],
      languages: [],
      linkedinUrl: "",
      githubUrl: "",
      portfolioUrl: "",
    },
    questions: {
      answers: [],
    },
    documents: {
      coverLetterText: "",
      otherFiles: [],
    },
    preferences: {
      howDidYouHear: "",
      referralId: "",
      jobAlertEmail: false,
      jobAlertPush: false,
      aiScreeningOptOut: aiOptOut,
      privacyConsent: {
        policyVersion: PRIVACY_POLICY_VERSION,
        timestamp: "",
      },
      accommodationRequest: "",
    },
  };
  return draft;
}
