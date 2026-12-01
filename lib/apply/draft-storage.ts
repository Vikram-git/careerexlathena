import {
  applicationDraftSchema,
  type ApplicationDraft,
} from "@/lib/schemas/application";

const PREFIX = "exlc-apply-draft:";

export function draftKey(jobSlug: string): string {
  return `${PREFIX}${jobSlug}`;
}

export function loadDraft(jobSlug: string): ApplicationDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(draftKey(jobSlug));
    if (!raw) return null;
    const parsed = applicationDraftSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function saveDraft(draft: ApplicationDraft): void {
  if (typeof window === "undefined") return;
  try {
    const next: ApplicationDraft = {
      ...draft,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(draftKey(String(draft.jobSlug)), JSON.stringify(next));
  } catch {
    /* quota / private mode */
  }
}

export function clearDraft(jobSlug: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(draftKey(jobSlug));
  } catch {
    /* ignore */
  }
}

export function readAiOptOut(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem("exlc-ai-screening-opt-out") === "1";
  } catch {
    return false;
  }
}

export function writeAiOptOut(value: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      "exlc-ai-screening-opt-out",
      value ? "1" : "0",
    );
  } catch {
    /* ignore */
  }
}
