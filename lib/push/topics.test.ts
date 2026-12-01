import { describe, expect, it } from "vitest";
import { applicationTopic, jobTopic, parseJobTopic } from "./topics";

describe("push topics", () => {
  it("builds job topics", () => {
    expect(jobTopic("us", "Data Science")).toBe("jobs/US/data-science");
    expect(jobTopic("IN", "  Finance & Accounting ")).toBe(
      "jobs/IN/finance-accounting",
    );
  });

  it("builds application topics", () => {
    expect(applicationTopic("01ABC")).toBe("application/01ABC");
  });

  it("parses job topics", () => {
    expect(parseJobTopic("jobs/US/data-science")).toEqual({
      country: "US",
      department: "data-science",
    });
    expect(parseJobTopic("application/01ABC")).toBeNull();
  });
});
