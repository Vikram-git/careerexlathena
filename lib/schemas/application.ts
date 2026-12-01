/**
 * Shared Zod schemas for client (RHF) and server (API handlers).
 * One source of truth for the 8-step apply flow.
 */
import { z } from "zod";

export const PRIVACY_POLICY_VERSION = "2026-03-01";
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ALLOWED_RESUME_MIME = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;
export const ALLOWED_RESUME_EXT = [".pdf", ".doc", ".docx"] as const;

export const localFileMetaSchema = z.object({
  uploadId: z.string().min(1),
  fileName: z.string().min(1).max(255),
  mimeType: z.string().min(1),
  size: z.number().int().positive().max(MAX_UPLOAD_BYTES),
  kind: z.enum(["resume", "coverLetter", "certificate", "other"]),
});

export type LocalFileMeta = z.infer<typeof localFileMetaSchema>;

export const privacyConsentSchema = z.object({
  accepted: z.literal(true, {
    errorMap: () => ({ message: "Privacy notice consent is required" }),
  }),
  policyVersion: z.string().min(1),
  timestamp: z.string().datetime(),
});

export const employmentEntrySchema = z
  .object({
    company: z.string().trim().min(1).max(200),
    title: z.string().trim().min(1).max(200),
    from: z.string().min(1), // YYYY-MM
    to: z.string().optional(),
    isPresent: z.boolean().default(false),
    location: z.string().trim().max(200).optional(),
    description: z.string().trim().max(2000).optional(),
  })
  .superRefine((val, ctx) => {
    if (!val.isPresent && !val.to) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "End date required unless Present",
        path: ["to"],
      });
    }
  });

export const educationEntrySchema = z.object({
  degree: z.string().trim().min(1).max(200),
  specialization: z.string().trim().max(200).optional(),
  institution: z.string().trim().min(1).max(200),
  year: z.coerce.number().int().min(1950).max(2100),
  grade: z.string().trim().max(50).optional(),
});

export const certificationEntrySchema = z.object({
  name: z.string().trim().min(1).max(200),
  issuer: z.string().trim().max(200).optional(),
  year: z.coerce.number().int().min(1950).max(2100).optional(),
});

export const screeningAnswerSchema = z.object({
  questionId: z.string().min(1),
  value: z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]),
});

export const applicationBasicsSchema = z.object({
  resume: localFileMetaSchema,
  firstName: z.string().trim().min(1, "First name is required").max(100),
  lastName: z.string().trim().min(1, "Last name is required").max(100),
  email: z.string().trim().email("Enter a valid email").max(254),
  mobileCountry: z.string().trim().min(2).max(3),
  mobileNational: z.string().trim().min(4).max(20),
  mobileE164: z.string().trim().min(8).max(20),
  currentLocation: z.string().trim().min(1, "Location is required").max(200),
});

export const applicationExperienceBaseSchema = z.object({
  level: z.enum(["fresher", "experienced"]),
  totalYears: z.coerce.number().int().min(0).max(50).default(0),
  totalMonths: z.coerce.number().int().min(0).max(11).default(0),
  currentCompany: z.string().trim().max(200).optional(),
  currentDesignation: z.string().trim().max(200).optional(),
  currentCtc: z.string().trim().max(40).optional(),
  expectedCtc: z.string().trim().max(40).optional(),
  ctcCurrency: z.string().trim().max(8).optional(),
  noticePeriod: z
    .enum(["immediate", "15", "30", "60", "90", "90+"])
    .optional(),
  history: z.array(employmentEntrySchema).default([]),
});

export const applicationExperienceSchema =
  applicationExperienceBaseSchema.superRefine((val, ctx) => {
    if (val.level === "experienced") {
      if (val.totalYears === 0 && val.totalMonths === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Enter total experience",
          path: ["totalYears"],
        });
      }
      if (!val.noticePeriod) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Notice period is required",
          path: ["noticePeriod"],
        });
      }
    }
  });

export const applicationEducationSchema = z.object({
  highestQualification: z.string().trim().min(1, "Required").max(200),
  education: z.array(educationEntrySchema).min(1, "Add at least one education entry"),
  certifications: z.array(certificationEntrySchema).default([]),
});

export const applicationSkillsSchema = z.object({
  skills: z.array(z.string().trim().min(1)).min(1, "Add at least one skill"),
  languages: z.array(z.string().trim().min(1)).default([]),
  linkedinUrl: z
    .string()
    .trim()
    .url("Enter a valid URL")
    .optional()
    .or(z.literal("")),
  githubUrl: z
    .string()
    .trim()
    .url("Enter a valid URL")
    .optional()
    .or(z.literal("")),
  portfolioUrl: z
    .string()
    .trim()
    .url("Enter a valid URL")
    .optional()
    .or(z.literal("")),
});

export const applicationQuestionsSchema = z.object({
  answers: z.array(screeningAnswerSchema).default([]),
  workAuthorized: z.boolean({
    required_error: "Work authorization is required",
  }),
  willingToRelocate: z.boolean().optional(),
  preferredWorkMode: z.enum(["onsite", "hybrid", "remote"]).optional(),
});

export const applicationDocumentsSchema = z.object({
  coverLetterText: z.string().trim().max(10000).optional(),
  coverLetterFile: localFileMetaSchema.optional(),
  otherFiles: z.array(localFileMetaSchema).max(5).default([]),
});

export const applicationPreferencesSchema = z.object({
  howDidYouHear: z.string().trim().min(1, "Required").max(200),
  referralId: z.string().trim().max(100).optional(),
  jobAlertEmail: z.boolean().default(false),
  jobAlertPush: z.boolean().default(false),
  aiScreeningOptOut: z.boolean().default(false),
  privacyConsent: privacyConsentSchema,
  impersonationAck: z.literal(true, {
    errorMap: () => ({
      message: "You must acknowledge the impersonation warning",
    }),
  }),
  accommodationRequest: z.string().trim().max(2000).optional(),
});

export const applicationSubmitSchema = z.object({
  jobId: z.string().min(1),
  jobSlug: z.string().min(1),
  basics: applicationBasicsSchema,
  experience: applicationExperienceSchema,
  education: applicationEducationSchema,
  skills: applicationSkillsSchema,
  questions: applicationQuestionsSchema,
  documents: applicationDocumentsSchema,
  preferences: applicationPreferencesSchema,
});

/** Draft may be partial — stored in localStorage (no server). */
export const applicationDraftSchema = z.object({
  version: z.literal(1).default(1),
  jobId: z.string().min(1),
  jobSlug: z.string().min(1),
  jobTitle: z.string().optional(),
  step: z.number().int().min(1).max(8).default(1),
  updatedAt: z.string().datetime(),
  basics: applicationBasicsSchema.partial().optional(),
  experience: applicationExperienceBaseSchema.partial().optional(),
  education: applicationEducationSchema.partial().optional(),
  skills: applicationSkillsSchema.partial().optional(),
  questions: applicationQuestionsSchema.partial().optional(),
  documents: applicationDocumentsSchema.partial().optional(),
  preferences: z
    .object({
      howDidYouHear: z.string().optional(),
      referralId: z.string().optional(),
      jobAlertEmail: z.boolean().optional(),
      jobAlertPush: z.boolean().optional(),
      aiScreeningOptOut: z.boolean().optional(),
      privacyConsent: z
        .object({
          accepted: z.boolean().optional(),
          policyVersion: z.string().optional(),
          timestamp: z.string().optional(),
        })
        .optional(),
      impersonationAck: z.boolean().optional(),
      accommodationRequest: z.string().optional(),
    })
    .optional(),
});

export type ApplicationBasics = z.infer<typeof applicationBasicsSchema>;
export type ApplicationExperience = z.infer<typeof applicationExperienceSchema>;
export type ApplicationEducation = z.infer<typeof applicationEducationSchema>;
export type ApplicationSkills = z.infer<typeof applicationSkillsSchema>;
export type ApplicationQuestions = z.infer<typeof applicationQuestionsSchema>;
export type ApplicationDocuments = z.infer<typeof applicationDocumentsSchema>;
export type ApplicationPreferences = z.infer<
  typeof applicationPreferencesSchema
>;
export type ApplicationSubmit = z.infer<typeof applicationSubmitSchema>;
export type ApplicationDraft = z.infer<typeof applicationDraftSchema>;

export const APPLY_STEPS = [
  { id: 1, key: "basics", label: "Resume & basics" },
  { id: 2, key: "experience", label: "Experience" },
  { id: 3, key: "education", label: "Education" },
  { id: 4, key: "skills", label: "Skills" },
  { id: 5, key: "questions", label: "Job questions" },
  { id: 6, key: "documents", label: "Documents" },
  { id: 7, key: "preferences", label: "Preferences" },
  { id: 8, key: "review", label: "Review" },
] as const;

export type ApplyStepKey = (typeof APPLY_STEPS)[number]["key"];

export function stepSchema(step: number) {
  switch (step) {
    case 1:
      return applicationBasicsSchema;
    case 2:
      return applicationExperienceSchema;
    case 3:
      return applicationEducationSchema;
    case 4:
      return applicationSkillsSchema;
    case 5:
      return applicationQuestionsSchema;
    case 6:
      return applicationDocumentsSchema;
    case 7:
      return applicationPreferencesSchema;
    case 8:
      return applicationSubmitSchema;
    default:
      return applicationBasicsSchema;
  }
}
