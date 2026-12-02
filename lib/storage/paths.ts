export function tmpUploadKey(uploadId: string, fileName: string): string {
  return `uploads/tmp/${uploadId}/${fileName}`;
}

export function applicationPrefix(
  jobId: string,
  applicationId: string,
  when = new Date(),
): string {
  const yyyy = String(when.getUTCFullYear());
  const mm = String(when.getUTCMonth() + 1).padStart(2, "0");
  return `applications/${jobId}/${yyyy}/${mm}/${applicationId}/`;
}

export function applicationJsonKey(prefix: string): string {
  return `${prefix}application.json`;
}

export function statusJsonKey(prefix: string): string {
  return `${prefix}status.json`;
}

export function applicationFileKey(prefix: string, fileName: string): string {
  return `${prefix}files/${fileName}`;
}

export function dedupeKey(jobId: string, emailHash: string): string {
  return `dedupe/${jobId}/${emailHash}.json`;
}

export function applicationIdIndexKey(applicationId: string): string {
  return `applications/by-id/${applicationId}.json`;
}

export function auditKey(eventId: string, when = new Date()): string {
  const date = when.toISOString().slice(0, 10);
  return `audit/${date}/${eventId}.json`;
}

export function subscriptionKey(topic: string, endpointHash: string): string {
  return `subscriptions/${topic}/${endpointHash}.json`;
}

export function publicJobKey(slug: string): string {
  return `jobs/${slug}.json`;
}

export function publicIndexKey(): string {
  return "jobs/index.json";
}

export function publicTaxonomyKey(): string {
  return "meta/taxonomy.json";
}
