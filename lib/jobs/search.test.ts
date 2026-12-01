import { describe, expect, it } from "vitest";
import {
  filterJobs,
  formatExperience,
  formatPostedAgo,
  parseJobFilters,
  searchJobs,
} from "./search";
import type { JobIndexItem } from "./types";

const sample: JobIndexItem[] = [
  {
    id: "1",
    slug: "ds-ny",
    title: "Senior Data Scientist",
    department: "Data Science",
    employmentType: "full-time",
    workMode: "hybrid",
    country: "United States",
    countryCode: "US",
    location: "New York, NY",
    region: "americas",
    experienceMinYears: 5,
    experienceMaxYears: 10,
    skills: ["Python", "SQL"],
    postedAt: new Date().toISOString(),
    status: "open",
  },
  {
    id: "2",
    slug: "ops-in",
    title: "Operations Analyst",
    department: "Operations",
    employmentType: "full-time",
    workMode: "onsite",
    country: "India",
    countryCode: "IN",
    location: "Bengaluru",
    region: "apac",
    experienceMinYears: 1,
    experienceMaxYears: 3,
    skills: ["Communication"],
    postedAt: "2020-01-01T00:00:00.000Z",
    status: "open",
  },
];

describe("job search", () => {
  it("filters by country", () => {
    const filters = parseJobFilters({ country: "US" });
    expect(filterJobs(sample, filters)).toHaveLength(1);
  });

  it("searches with fuse", () => {
    const filters = parseJobFilters({ q: "python data", sort: "relevance" });
    const { items, total } = searchJobs(sample, filters);
    expect(total).toBeGreaterThanOrEqual(1);
    expect(items[0]?.slug).toBe("ds-ny");
  });

  it("formats helpers", () => {
    expect(formatExperience(0, 1)).toContain("Fresher");
    expect(formatPostedAgo(new Date().toISOString())).toMatch(/Just now|ago/);
  });
});
