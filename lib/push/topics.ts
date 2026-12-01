/** Topic helpers — sharded prefixes keep subscription listing cheap. */

export function jobTopic(countryCode: string, department: string): string {
  const country = countryCode.trim().toUpperCase() || "XX";
  const dept = department
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "general";
  return `jobs/${country}/${dept}`;
}

export function applicationTopic(applicationId: string): string {
  return `application/${applicationId}`;
}

export function parseJobTopic(topic: string): {
  country: string;
  department: string;
} | null {
  const m = /^jobs\/([A-Z]{2})\/([a-z0-9-]+)$/.exec(topic);
  if (!m) return null;
  return { country: m[1]!, department: m[2]! };
}
