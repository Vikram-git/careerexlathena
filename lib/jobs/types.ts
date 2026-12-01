import { z } from "zod";

export const screeningQuestionSchema = z.object({
  id: z.string(),
  type: z.enum(["text", "number", "yesno", "single", "multi"]),
  label: z.string(),
  required: z.boolean().default(false),
  options: z.array(z.string()).optional(),
});

export const jobSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  department: z.string(),
  employmentType: z.enum([
    "full-time",
    "part-time",
    "contract",
    "internship",
  ]),
  workMode: z.enum(["onsite", "hybrid", "remote"]),
  country: z.string(),
  countryCode: z.string().length(2),
  location: z.string(),
  region: z.enum(["americas", "emea", "apac"]),
  experienceMinYears: z.number().min(0),
  experienceMaxYears: z.number().min(0),
  skills: z.array(z.string()),
  postedAt: z.string().datetime(),
  status: z.enum(["open", "closed"]).default("open"),
  descriptionHtml: z.string().optional(),
  responsibilities: z.array(z.string()).optional(),
  requirements: z.array(z.string()).optional(),
  screeningQuestions: z.array(screeningQuestionSchema).optional(),
});

export const jobIndexItemSchema = jobSchema.omit({
  descriptionHtml: true,
  responsibilities: true,
  requirements: true,
  screeningQuestions: true,
});

export const jobIndexSchema = z.object({
  updatedAt: z.string().datetime(),
  jobs: z.array(jobIndexItemSchema),
});

export type Job = z.infer<typeof jobSchema>;
export type JobIndexItem = z.infer<typeof jobIndexItemSchema>;
export type JobIndex = z.infer<typeof jobIndexSchema>;
export type ScreeningQuestion = z.infer<typeof screeningQuestionSchema>;

export type JobSort = "relevance" | "newest";

export type JobFilters = {
  q: string;
  location: string;
  country: string;
  department: string;
  employmentType: string;
  workMode: string;
  experienceMin: number;
  experienceMax: number;
  posted: "" | "24h" | "7d" | "30d";
  sort: JobSort;
  page: number;
};
