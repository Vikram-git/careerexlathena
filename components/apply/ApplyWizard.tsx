"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildDemoDraft, demoResumeFile } from "@/lib/apply/demo-data";
import { emptyDraft } from "@/lib/apply/defaults";
import {
  clearDraft,
  loadDraft,
  readAiOptOut,
  saveDraft,
  writeAiOptOut,
} from "@/lib/apply/draft-storage";
import { dialOptions, toE164 } from "@/lib/apply/phone";
import { takeCachedUploads } from "@/lib/apply/upload-cache";
import { uploadFileToStore } from "@/lib/apply/upload-client";
import type { Job } from "@/lib/jobs/types";
import type { LocalFileMeta } from "@/lib/schemas/application";
import {
  APPLY_STEPS,
  PRIVACY_POLICY_VERSION,
  applicationBasicsSchema,
  applicationDocumentsSchema,
  applicationEducationSchema,
  applicationExperienceSchema,
  applicationPreferencesSchema,
  applicationQuestionsSchema,
  applicationSkillsSchema,
  applicationSubmitSchema,
  type ApplicationDraft,
} from "@/lib/schemas/application";
import { csrfHeaders } from "@/lib/security/csrf-client";
import { ChipInput } from "./ChipInput";
import { FileDropzone } from "./FileDropzone";
import { LeavePageGuard } from "./LeavePageGuard";
import { Stepper } from "./Stepper";
import { TurnstileWidget } from "./TurnstileWidget";
import { focusFirstError } from "./focusFirstError";
import styles from "./apply.module.css";

type ApplyWizardProps = {
  job: Job;
  skillSuggestions: string[];
  resumeParseEnabled: boolean;
  privacyNoticeUrl: string;
};

type FieldErrors = Record<string, string>;

function flattenZod(err: {
  flatten: () => {
    fieldErrors: Record<string, string[] | undefined>;
    formErrors: string[];
  };
}): FieldErrors {
  const flat = err.flatten();
  const out: FieldErrors = {};
  for (const [k, v] of Object.entries(flat.fieldErrors)) {
    if (v?.[0]) out[k] = v[0];
  }
  if (flat.formErrors[0]) out._form = flat.formErrors[0];
  return out;
}

export function ApplyWizard({
  job,
  skillSuggestions,
  resumeParseEnabled,
  privacyNoticeUrl,
}: ApplyWizardProps) {
  const router = useRouter();
  const panelRef = useRef<HTMLDivElement>(null);
  const dials = useMemo(() => dialOptions(), []);
  const [draft, setDraft] = useState<ApplicationDraft>(() =>
    emptyDraft(job.id, job.slug, job.title, false),
  );
  const [hydrated, setHydrated] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [parseNote, setParseNote] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [fillingDemo, setFillingDemo] = useState(false);
  const [sessionUser, setSessionUser] = useState<{
    name?: string;
    email: string;
  } | null>(null);
  const [easyReady, setEasyReady] = useState(false);

  useEffect(() => {
    const existing = loadDraft(job.slug);
    const ai = readAiOptOut();
    if (existing && existing.jobId === job.id) {
      setDraft({
        ...existing,
        preferences: {
          ...existing.preferences,
          aiScreeningOptOut:
            existing.preferences?.aiScreeningOptOut ?? ai,
        },
      });
    } else {
      setDraft(emptyDraft(job.id, job.slug, job.title, ai));
    }
    setHydrated(true);
  }, [job.id, job.slug, job.title]);

  useEffect(() => {
    if (!hydrated) return;
    void fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            user?: { name?: string; email: string } | null;
            profile?: {
              phone?: string;
              location?: string;
              skills?: string[];
              linkedin?: string;
              github?: string;
              portfolio?: string;
            };
          } | null,
        ) => {
          if (!data?.user) return;
          setSessionUser(data.user);
          const nameParts = (data.user.name ?? "").trim().split(/\s+/);
          const firstName = nameParts[0] ?? "";
          const lastName = nameParts.slice(1).join(" ");
          setDraft((prev) => {
            const hasContent =
              Boolean(prev.basics?.firstName) ||
              Boolean(prev.basics?.email) ||
              Boolean(prev.basics?.mobileNational);
            if (hasContent) {
              setEasyReady(true);
              return prev;
            }
            setEasyReady(true);
            return {
              ...prev,
              basics: {
                ...prev.basics,
                firstName: firstName || prev.basics?.firstName || "",
                lastName: lastName || prev.basics?.lastName || "",
                email: data.user!.email,
                currentLocation:
                  data.profile?.location || prev.basics?.currentLocation || "",
                mobileNational:
                  data.profile?.phone?.replace(/\D/g, "").slice(-10) ||
                  prev.basics?.mobileNational ||
                  "",
                mobileCountry: prev.basics?.mobileCountry || "IN",
              },
              skills: {
                ...prev.skills,
                skills: data.profile?.skills?.length
                  ? data.profile.skills
                  : prev.skills?.skills || [],
                linkedinUrl:
                  data.profile?.linkedin || prev.skills?.linkedinUrl || "",
                githubUrl: data.profile?.github || prev.skills?.githubUrl || "",
                portfolioUrl:
                  data.profile?.portfolio || prev.skills?.portfolioUrl || "",
              },
            };
          });
        },
      )
      .catch(() => undefined);
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveDraft(draft);
  }, [draft, hydrated]);

  const patch = useCallback((updater: (prev: ApplicationDraft) => ApplicationDraft) => {
    setDirty(true);
    setDraft(updater);
  }, []);

  const step = draft.step;

  function validateCurrent(): boolean {
    setErrors({});
    type Safe = { success: true } | { success: false; error: { flatten: () => { fieldErrors: Record<string, string[] | undefined>; formErrors: string[] } } };
    let result: Safe | null = null;
    switch (step) {
      case 1: {
        const basics = { ...(draft.basics ?? {}) };
        if (basics.mobileCountry && basics.mobileNational) {
          const phone = toE164(basics.mobileCountry, basics.mobileNational);
          if ("error" in phone) {
            setErrors({ mobileNational: phone.error });
            focusFirstError({ mobileNational: true }, panelRef.current);
            return false;
          }
          basics.mobileE164 = phone.e164;
          patch((d) => ({ ...d, basics }));
        }
        result = applicationBasicsSchema.safeParse(basics);
        break;
      }
      case 2:
        result = applicationExperienceSchema.safeParse(draft.experience);
        break;
      case 3:
        result = applicationEducationSchema.safeParse(draft.education);
        break;
      case 4:
        result = applicationSkillsSchema.safeParse(draft.skills);
        break;
      case 5: {
        const answers = [...(draft.questions?.answers ?? [])];
        for (const q of job.screeningQuestions ?? []) {
          if (!q.required) continue;
          const found = answers.find((a) => a.questionId === q.id);
          if (
            found === undefined ||
            found.value === "" ||
            found.value === undefined ||
            (Array.isArray(found.value) && found.value.length === 0)
          ) {
            setErrors({ [`q_${q.id}`]: "This question is required" });
            focusFirstError({ [`q_${q.id}`]: true }, panelRef.current);
            return false;
          }
        }
        result = applicationQuestionsSchema.safeParse(draft.questions);
        break;
      }
      case 6:
        result = applicationDocumentsSchema.safeParse(draft.documents);
        break;
      case 7: {
        const prefs = {
          howDidYouHear: draft.preferences?.howDidYouHear ?? "",
          referralId: draft.preferences?.referralId,
          jobAlertEmail: Boolean(draft.preferences?.jobAlertEmail),
          jobAlertPush: Boolean(draft.preferences?.jobAlertPush),
          aiScreeningOptOut: Boolean(draft.preferences?.aiScreeningOptOut),
          privacyConsent: {
            accepted: draft.preferences?.privacyConsent?.accepted === true,
            policyVersion: PRIVACY_POLICY_VERSION,
            timestamp:
              draft.preferences?.privacyConsent?.accepted === true
                ? new Date().toISOString()
                : "",
          },
          impersonationAck: draft.preferences?.impersonationAck === true,
          accommodationRequest: draft.preferences?.accommodationRequest,
        };
        const prefResult = applicationPreferencesSchema.safeParse(prefs);
        result = prefResult;
        if (prefResult.success) {
          patch((d) => ({
            ...d,
            preferences: {
              ...d.preferences,
              ...prefResult.data,
            },
          }));
        }
        break;
      }
      default:
        return true;
    }
    if (result && !result.success) {
      const fe = flattenZod(result.error);
      setErrors(fe);
      focusFirstError(fe, panelRef.current);
      return false;
    }
    return true;
  }

  function goNext() {
    if (!validateCurrent()) return;
    patch((d) => ({ ...d, step: Math.min(8, d.step + 1) }));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goBack() {
    setErrors({});
    patch((d) => ({ ...d, step: Math.max(1, d.step - 1) }));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit() {
    if (!validateCurrent()) return;
    // Re-validate privacy timestamp
    const prefs = {
      ...draft.preferences,
      privacyConsent: {
        accepted: true as const,
        policyVersion: PRIVACY_POLICY_VERSION,
        timestamp: new Date().toISOString(),
      },
      impersonationAck: true as const,
    };
    writeAiOptOut(Boolean(prefs.aiScreeningOptOut));

    const payload = {
      jobId: job.id,
      jobSlug: job.slug,
      basics: draft.basics,
      experience: draft.experience,
      education: draft.education,
      skills: draft.skills,
      questions: draft.questions,
      documents: draft.documents,
      preferences: prefs,
    };
    const parsed = applicationSubmitSchema.safeParse(payload);
    if (!parsed.success) {
      setErrors({
        _form: "Please complete all required steps before submitting.",
        ...flattenZod(parsed.error),
      });
      return;
    }

    setSubmitting(true);
    try {
      // Autofill may populate honeypot; only reject if it has a plausible URL.
      const hp = honeypot.trim();
      if (hp && (/^https?:\/\//i.test(hp) || hp.includes("."))) {
        setErrors({ _form: "Submit failed. Please try again." });
        return;
      }

      const fileMetas: LocalFileMeta[] = [];
      if (parsed.data.basics.resume) fileMetas.push(parsed.data.basics.resume);
      if (parsed.data.documents.coverLetterFile) {
        fileMetas.push(parsed.data.documents.coverLetterFile);
      }
      fileMetas.push(...(parsed.data.documents.otherFiles ?? []));
      const inlineUploads = takeCachedUploads(
        fileMetas.map((f) => f.uploadId),
      );

      const csrf = await csrfHeaders().catch(
        () => ({} as Record<string, string>),
      );
      const res = await fetch("/api/applications", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", ...csrf },
        body: JSON.stringify({
          ...parsed.data,
          jobTitle: job.title,
          website: "", // honeypot always empty in payload
          turnstileToken: turnstileToken || undefined,
          inlineUploads:
            Object.keys(inlineUploads).length > 0 ? inlineUploads : undefined,
        }),
      });
      const data = (await res.json()) as {
        applicationId?: string;
        trackingToken?: string;
        error?: string;
        code?: string;
        details?: unknown;
      };
      if (res.status === 409) {
        setErrors({
          _form: data.error ?? "You have already applied to this job.",
        });
        return;
      }
      if (!res.ok || !data.applicationId || !data.trackingToken) {
        setErrors({
          _form: data.error ?? "Submit failed. Please try again.",
        });
        return;
      }
      sessionStorage.setItem(
        `exlc-app-receipt:${data.applicationId}`,
        JSON.stringify({
          applicationId: data.applicationId,
          token: data.trackingToken,
          jobSlug: job.slug,
          jobTitle: job.title,
          submittedAt: new Date().toISOString(),
          aiScreeningOptOut: parsed.data.preferences.aiScreeningOptOut,
        }),
      );
      clearDraft(job.slug);
      setDirty(false);
      router.push(
        `/careers/jobs/${job.slug}/apply/success?id=${encodeURIComponent(data.applicationId)}&token=${encodeURIComponent(data.trackingToken)}`,
      );
    } catch {
      setErrors({ _form: "Network error while submitting. Please retry." });
    } finally {
      setSubmitting(false);
    }
  }

  function setAnswer(questionId: string, value: string | number | boolean | string[]) {
    patch((d) => {
      const answers = [...(d.questions?.answers ?? [])].filter(
        (a) => a.questionId !== questionId,
      );
      answers.push({ questionId, value });
      return {
        ...d,
        questions: { ...d.questions, answers },
      };
    });
  }

  async function fillDemoData() {
    setFillingDemo(true);
    setErrors({});
    setParseNote(null);
    try {
      const resume = await uploadFileToStore(demoResumeFile(), "resume");
      const ai = readAiOptOut();
      const next = buildDemoDraft(job, resume, ai);
      next.step = 8;
      setDraft(next);
      setDirty(true);
      setParseNote("Demo data loaded for all 8 steps — review and submit.");
    } catch {
      setErrors({
        _form: "Could not load demo data (resume upload failed). Try again.",
      });
    } finally {
      setFillingDemo(false);
    }
  }

  function getAnswer(questionId: string) {
    return draft.questions?.answers?.find((a) => a.questionId === questionId)
      ?.value;
  }

  const aiOptOut = Boolean(draft.preferences?.aiScreeningOptOut);
  const showResumeParse = resumeParseEnabled && !aiOptOut;

  if (!hydrated) {
    return (
      <div className={styles.shell}>
        <p>Loading application…</p>
      </div>
    );
  }

  return (
    <div className={styles.shell}>
      <LeavePageGuard enabled={dirty && step < 8} />
      <Link href={`/careers/jobs/${job.slug}`} className={styles.back}>
        ← {job.title}
      </Link>
      <h1 className={styles.title}>Apply for {job.title}</h1>
      <p className={styles.jobMeta}>
        {job.department} · {job.location}, {job.country}
      </p>
      {sessionUser ? (
        <div className={styles.demoBar}>
          <button
            type="button"
            className={styles.demoBtn}
            disabled={!easyReady || submitting}
            onClick={() => {
              setParseNote(
                "Easy Apply: profile fields loaded. Attach your resume, review steps, and submit.",
              );
              patch((d) => ({ ...d, step: 1 }));
            }}
          >
            Easy Apply ({sessionUser.email})
          </button>
          <span className={styles.demoHint}>
            Prefills from your saved dashboard profile
          </span>
        </div>
      ) : (
        <div className={styles.demoBar}>
          <Link
            href={`/login?next=/careers/jobs/${job.slug}/apply`}
            className={styles.demoBtn}
          >
            Log in for Easy Apply
          </Link>
          <span className={styles.demoHint}>
            Save your profile once and apply faster next time
          </span>
        </div>
      )}
      <div className={styles.demoBar}>
        <button
          type="button"
          className={`${styles.demoBtn} ${styles.demoBtnPrimary}`}
          onClick={() => void fillDemoData()}
          disabled={fillingDemo || submitting}
        >
          {fillingDemo ? "Filling demo…" : "Fill demo data (steps 1–8)"}
        </button>
        <span className={styles.demoHint}>
          Auto-fills resume, experience, education, skills, questions,
          documents, and preferences — then opens Review
        </span>
      </div>

      <Stepper
        step={step}
        onJump={(s) => {
          setErrors({});
          patch((d) => ({ ...d, step: s }));
        }}
      />

      <div className={styles.panel} ref={panelRef} key={step}>
        <h2 className={styles.panelTitle}>
          {APPLY_STEPS[step - 1]?.label}
        </h2>
        <div className={styles.live} aria-live="polite">
          {errors._form ? (
            <p className={styles.error} role="alert">
              {errors._form}
            </p>
          ) : null}
        </div>

        {step === 1 ? (
          <>
            <FileDropzone
              kind="resume"
              label="Resume"
              hint="PDF, DOC, or DOCX up to 5MB"
              value={draft.basics?.resume}
              onChange={(meta) =>
                patch((d) => ({
                  ...d,
                  basics: { ...d.basics, resume: meta ?? undefined },
                }))
              }
            />
            {errors.resume ? <p className={styles.error}>{errors.resume}</p> : null}
            {showResumeParse ? (
              <button
                type="button"
                className={styles.btnGhost}
                style={{ marginTop: 12 }}
                onClick={() =>
                  setParseNote(
                    "Resume parse is enabled by feature flag. Autofill is skipped when AI screening is opted out.",
                  )
                }
              >
                Autofill from resume (optional)
              </button>
            ) : null}
            {parseNote ? <p className={styles.hint}>{parseNote}</p> : null}

            <div className={styles.grid2} style={{ marginTop: 16 }}>
              <label className={styles.field}>
                <span className={styles.label}>First name</span>
                <input
                  name="firstName"
                  className={`${styles.input} ${errors.firstName ? styles.inputError : ""}`}
                  value={draft.basics?.firstName ?? ""}
                  onBlur={(e) => {
                    if (!e.target.value.trim()) {
                      setErrors((prev) => ({
                        ...prev,
                        firstName: "First name is required",
                      }));
                    } else {
                      setErrors((prev) => {
                        const next = { ...prev };
                        delete next.firstName;
                        return next;
                      });
                    }
                  }}
                  onChange={(e) =>
                    patch((d) => ({
                      ...d,
                      basics: { ...d.basics, firstName: e.target.value },
                    }))
                  }
                  aria-invalid={Boolean(errors.firstName)}
                />
                {errors.firstName ? (
                  <p className={styles.error}>{errors.firstName}</p>
                ) : null}
              </label>
              <label className={styles.field}>
                <span className={styles.label}>Last name</span>
                <input
                  name="lastName"
                  className={`${styles.input} ${errors.lastName ? styles.inputError : ""}`}
                  value={draft.basics?.lastName ?? ""}
                  onBlur={(e) => {
                    if (!e.target.value.trim()) {
                      setErrors((prev) => ({
                        ...prev,
                        lastName: "Last name is required",
                      }));
                    } else {
                      setErrors((prev) => {
                        const next = { ...prev };
                        delete next.lastName;
                        return next;
                      });
                    }
                  }}
                  onChange={(e) =>
                    patch((d) => ({
                      ...d,
                      basics: { ...d.basics, lastName: e.target.value },
                    }))
                  }
                />
                {errors.lastName ? (
                  <p className={styles.error}>{errors.lastName}</p>
                ) : null}
              </label>
            </div>

            <label className={styles.field}>
              <span className={styles.label}>Email</span>
              <input
                name="email"
                type="email"
                className={`${styles.input} ${errors.email ? styles.inputError : ""}`}
                value={draft.basics?.email ?? ""}
                onBlur={(e) => {
                  const r = applicationBasicsSchema.shape.email.safeParse(
                    e.target.value,
                  );
                  if (!r.success) {
                    setErrors((prev) => ({
                      ...prev,
                      email: r.error.errors[0]?.message ?? "Invalid email",
                    }));
                  } else {
                    setErrors((prev) => {
                      const next = { ...prev };
                      delete next.email;
                      return next;
                    });
                  }
                }}
                onChange={(e) =>
                  patch((d) => ({
                    ...d,
                    basics: { ...d.basics, email: e.target.value },
                  }))
                }
              />
              {errors.email ? <p className={styles.error}>{errors.email}</p> : null}
            </label>

            <div className={styles.field}>
              <span className={styles.label}>Mobile</span>
              <div className={styles.phoneRow}>
                <select
                  className={styles.select}
                  value={draft.basics?.mobileCountry ?? "US"}
                  onChange={(e) =>
                    patch((d) => ({
                      ...d,
                      basics: { ...d.basics, mobileCountry: e.target.value },
                    }))
                  }
                  aria-label="Country calling code"
                >
                  {dials.map((d) => (
                    <option key={d.country} value={d.country}>
                      {d.label}
                    </option>
                  ))}
                </select>
                <input
                  name="mobileNational"
                  className={`${styles.input} ${errors.mobileNational || errors.mobileE164 ? styles.inputError : ""}`}
                  value={draft.basics?.mobileNational ?? ""}
                  placeholder="Mobile number"
                  onBlur={() => {
                    const country = draft.basics?.mobileCountry ?? "US";
                    const national = draft.basics?.mobileNational ?? "";
                    if (!national.trim()) {
                      setErrors((prev) => ({
                        ...prev,
                        mobileNational: "Mobile number is required",
                      }));
                      return;
                    }
                    const phone = toE164(country, national);
                    if ("error" in phone) {
                      setErrors((prev) => ({
                        ...prev,
                        mobileNational: phone.error,
                      }));
                    } else {
                      setErrors((prev) => {
                        const next = { ...prev };
                        delete next.mobileNational;
                        delete next.mobileE164;
                        return next;
                      });
                      patch((d) => ({
                        ...d,
                        basics: { ...d.basics, mobileE164: phone.e164 },
                      }));
                    }
                  }}
                  onChange={(e) =>
                    patch((d) => ({
                      ...d,
                      basics: { ...d.basics, mobileNational: e.target.value },
                    }))
                  }
                />
              </div>
              {errors.mobileNational || errors.mobileE164 ? (
                <p className={styles.error}>
                  {errors.mobileNational || errors.mobileE164}
                </p>
              ) : null}
            </div>

            <label className={styles.field}>
              <span className={styles.label}>Current location</span>
              <input
                name="currentLocation"
                className={`${styles.input} ${errors.currentLocation ? styles.inputError : ""}`}
                value={draft.basics?.currentLocation ?? ""}
                onBlur={(e) => {
                  if (!e.target.value.trim()) {
                    setErrors((prev) => ({
                      ...prev,
                      currentLocation: "Location is required",
                    }));
                  } else {
                    setErrors((prev) => {
                      const next = { ...prev };
                      delete next.currentLocation;
                      return next;
                    });
                  }
                }}
                onChange={(e) =>
                  patch((d) => ({
                    ...d,
                    basics: { ...d.basics, currentLocation: e.target.value },
                  }))
                }
              />
              {errors.currentLocation ? (
                <p className={styles.error}>{errors.currentLocation}</p>
              ) : null}
            </label>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <div className={styles.radioRow} role="radiogroup" aria-label="Experience level">
              {(["fresher", "experienced"] as const).map((level) => (
                <label key={level}>
                  <input
                    type="radio"
                    name="level"
                    checked={draft.experience?.level === level}
                    onChange={() =>
                      patch((d) => ({
                        ...d,
                        experience: { ...d.experience, level },
                      }))
                    }
                  />{" "}
                  {level === "fresher" ? "Fresher" : "Experienced"}
                </label>
              ))}
            </div>

            {draft.experience?.level === "experienced" ? (
              <>
                <div className={styles.grid2}>
                  <label className={styles.field}>
                    <span className={styles.label}>Total experience (years)</span>
                    <input
                      name="totalYears"
                      type="number"
                      min={0}
                      max={50}
                      className={styles.input}
                      value={draft.experience?.totalYears ?? 0}
                      onChange={(e) =>
                        patch((d) => ({
                          ...d,
                          experience: {
                            ...d.experience,
                            totalYears: Number(e.target.value),
                          },
                        }))
                      }
                    />
                    {errors.totalYears ? (
                      <p className={styles.error}>{errors.totalYears}</p>
                    ) : null}
                  </label>
                  <label className={styles.field}>
                    <span className={styles.label}>Months</span>
                    <input
                      type="number"
                      min={0}
                      max={11}
                      className={styles.input}
                      value={draft.experience?.totalMonths ?? 0}
                      onChange={(e) =>
                        patch((d) => ({
                          ...d,
                          experience: {
                            ...d.experience,
                            totalMonths: Number(e.target.value),
                          },
                        }))
                      }
                    />
                  </label>
                </div>
                <div className={styles.grid2}>
                  <label className={styles.field}>
                    <span className={styles.label}>Current company</span>
                    <input
                      className={styles.input}
                      value={draft.experience?.currentCompany ?? ""}
                      onChange={(e) =>
                        patch((d) => ({
                          ...d,
                          experience: {
                            ...d.experience,
                            currentCompany: e.target.value,
                          },
                        }))
                      }
                    />
                  </label>
                  <label className={styles.field}>
                    <span className={styles.label}>Current designation</span>
                    <input
                      className={styles.input}
                      value={draft.experience?.currentDesignation ?? ""}
                      onChange={(e) =>
                        patch((d) => ({
                          ...d,
                          experience: {
                            ...d.experience,
                            currentDesignation: e.target.value,
                          },
                        }))
                      }
                    />
                  </label>
                </div>
                <div className={styles.grid2}>
                  <label className={styles.field}>
                    <span className={styles.label}>Current CTC (optional)</span>
                    <input
                      className={styles.input}
                      value={draft.experience?.currentCtc ?? ""}
                      onChange={(e) =>
                        patch((d) => ({
                          ...d,
                          experience: {
                            ...d.experience,
                            currentCtc: e.target.value,
                          },
                        }))
                      }
                    />
                  </label>
                  <label className={styles.field}>
                    <span className={styles.label}>Expected CTC (optional)</span>
                    <input
                      className={styles.input}
                      value={draft.experience?.expectedCtc ?? ""}
                      onChange={(e) =>
                        patch((d) => ({
                          ...d,
                          experience: {
                            ...d.experience,
                            expectedCtc: e.target.value,
                          },
                        }))
                      }
                    />
                  </label>
                </div>
                <label className={styles.field}>
                  <span className={styles.label}>Currency</span>
                  <select
                    className={styles.select}
                    value={draft.experience?.ctcCurrency ?? "USD"}
                    onChange={(e) =>
                      patch((d) => ({
                        ...d,
                        experience: {
                          ...d.experience,
                          ctcCurrency: e.target.value,
                        },
                      }))
                    }
                  >
                    {["USD", "INR", "GBP", "EUR", "AUD", "CAD", "ZAR"].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>Notice period</span>
                  <select
                    name="noticePeriod"
                    className={`${styles.select} ${errors.noticePeriod ? styles.inputError : ""}`}
                    value={draft.experience?.noticePeriod ?? ""}
                    onChange={(e) =>
                      patch((d) => ({
                        ...d,
                        experience: {
                          ...d.experience,
                          noticePeriod: e.target.value as
                            | "immediate"
                            | "15"
                            | "30"
                            | "60"
                            | "90"
                            | "90+",
                        },
                      }))
                    }
                  >
                    <option value="">Select</option>
                    <option value="immediate">Immediate</option>
                    <option value="15">15 days</option>
                    <option value="30">30 days</option>
                    <option value="60">60 days</option>
                    <option value="90">90 days</option>
                    <option value="90+">90+ days</option>
                  </select>
                  {errors.noticePeriod ? (
                    <p className={styles.error}>{errors.noticePeriod}</p>
                  ) : null}
                </label>
              </>
            ) : null}

            <div style={{ marginTop: 16 }}>
              <div className={styles.repeaterHead}>
                <span>Employment history</span>
                <button
                  type="button"
                  className={styles.btnGhost}
                  onClick={() =>
                    patch((d) => ({
                      ...d,
                      experience: {
                        ...d.experience,
                        history: [
                          ...(d.experience?.history ?? []),
                          {
                            company: "",
                            title: "",
                            from: "",
                            isPresent: false,
                          },
                        ],
                      },
                    }))
                  }
                >
                  Add role
                </button>
              </div>
              {(draft.experience?.history ?? []).map((row, idx) => (
                <div key={idx} className={styles.repeater}>
                  <div className={styles.repeaterHead}>
                    <span>Role {idx + 1}</span>
                    <button
                      type="button"
                      className={styles.editLink}
                      onClick={() =>
                        patch((d) => ({
                          ...d,
                          experience: {
                            ...d.experience,
                            history: (d.experience?.history ?? []).filter(
                              (_, i) => i !== idx,
                            ),
                          },
                        }))
                      }
                    >
                      Remove
                    </button>
                  </div>
                  <div className={styles.grid2}>
                    <label className={styles.field}>
                      <span className={styles.label}>Company</span>
                      <input
                        className={styles.input}
                        value={row.company}
                        onChange={(e) =>
                          patch((d) => {
                            const history = [...(d.experience?.history ?? [])];
                            history[idx] = { ...row, company: e.target.value };
                            return {
                              ...d,
                              experience: { ...d.experience, history },
                            };
                          })
                        }
                      />
                    </label>
                    <label className={styles.field}>
                      <span className={styles.label}>Title</span>
                      <input
                        className={styles.input}
                        value={row.title}
                        onChange={(e) =>
                          patch((d) => {
                            const history = [...(d.experience?.history ?? [])];
                            history[idx] = { ...row, title: e.target.value };
                            return {
                              ...d,
                              experience: { ...d.experience, history },
                            };
                          })
                        }
                      />
                    </label>
                    <label className={styles.field}>
                      <span className={styles.label}>From</span>
                      <input
                        type="month"
                        className={styles.input}
                        value={row.from}
                        onChange={(e) =>
                          patch((d) => {
                            const history = [...(d.experience?.history ?? [])];
                            history[idx] = { ...row, from: e.target.value };
                            return {
                              ...d,
                              experience: { ...d.experience, history },
                            };
                          })
                        }
                      />
                    </label>
                    <label className={styles.field}>
                      <span className={styles.label}>To</span>
                      <input
                        type="month"
                        className={styles.input}
                        disabled={row.isPresent}
                        value={row.to ?? ""}
                        onChange={(e) =>
                          patch((d) => {
                            const history = [...(d.experience?.history ?? [])];
                            history[idx] = { ...row, to: e.target.value };
                            return {
                              ...d,
                              experience: { ...d.experience, history },
                            };
                          })
                        }
                      />
                    </label>
                  </div>
                  <label className={styles.checkRow}>
                    <input
                      type="checkbox"
                      checked={Boolean(row.isPresent)}
                      onChange={(e) =>
                        patch((d) => {
                          const history = [...(d.experience?.history ?? [])];
                          history[idx] = {
                            ...row,
                            isPresent: e.target.checked,
                            to: e.target.checked ? undefined : row.to,
                          };
                          return {
                            ...d,
                            experience: { ...d.experience, history },
                          };
                        })
                      }
                    />
                    Present
                  </label>
                  <label className={styles.field}>
                    <span className={styles.label}>Location</span>
                    <input
                      className={styles.input}
                      value={row.location ?? ""}
                      onChange={(e) =>
                        patch((d) => {
                          const history = [...(d.experience?.history ?? [])];
                          history[idx] = { ...row, location: e.target.value };
                          return {
                            ...d,
                            experience: { ...d.experience, history },
                          };
                        })
                      }
                    />
                  </label>
                  <label className={styles.field}>
                    <span className={styles.label}>Description</span>
                    <textarea
                      className={styles.textarea}
                      value={row.description ?? ""}
                      onChange={(e) =>
                        patch((d) => {
                          const history = [...(d.experience?.history ?? [])];
                          history[idx] = {
                            ...row,
                            description: e.target.value,
                          };
                          return {
                            ...d,
                            experience: { ...d.experience, history },
                          };
                        })
                      }
                    />
                  </label>
                </div>
              ))}
            </div>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <label className={styles.field}>
              <span className={styles.label}>Highest qualification</span>
              <input
                name="highestQualification"
                className={`${styles.input} ${errors.highestQualification ? styles.inputError : ""}`}
                value={draft.education?.highestQualification ?? ""}
                onChange={(e) =>
                  patch((d) => ({
                    ...d,
                    education: {
                      ...d.education,
                      highestQualification: e.target.value,
                    },
                  }))
                }
              />
              {errors.highestQualification ? (
                <p className={styles.error}>{errors.highestQualification}</p>
              ) : null}
            </label>

            <div className={styles.repeaterHead}>
              <span>Education</span>
              <button
                type="button"
                className={styles.btnGhost}
                onClick={() =>
                  patch((d) => ({
                    ...d,
                    education: {
                      ...d.education,
                      education: [
                        ...(d.education?.education ?? []),
                        {
                          degree: "",
                          institution: "",
                          year: new Date().getFullYear(),
                        },
                      ],
                    },
                  }))
                }
              >
                Add education
              </button>
            </div>
            {errors.education ? (
              <p className={styles.error}>{errors.education}</p>
            ) : null}
            {(draft.education?.education ?? []).map((row, idx) => (
              <div key={idx} className={styles.repeater}>
                <div className={styles.repeaterHead}>
                  <span>Entry {idx + 1}</span>
                  <button
                    type="button"
                    className={styles.editLink}
                    onClick={() =>
                      patch((d) => ({
                        ...d,
                        education: {
                          ...d.education,
                          education: (d.education?.education ?? []).filter(
                            (_, i) => i !== idx,
                          ),
                        },
                      }))
                    }
                  >
                    Remove
                  </button>
                </div>
                <div className={styles.grid2}>
                  <label className={styles.field}>
                    <span className={styles.label}>Degree</span>
                    <input
                      className={styles.input}
                      value={row.degree}
                      onChange={(e) =>
                        patch((d) => {
                          const education = [...(d.education?.education ?? [])];
                          education[idx] = { ...row, degree: e.target.value };
                          return {
                            ...d,
                            education: { ...d.education, education },
                          };
                        })
                      }
                    />
                  </label>
                  <label className={styles.field}>
                    <span className={styles.label}>Specialization</span>
                    <input
                      className={styles.input}
                      value={row.specialization ?? ""}
                      onChange={(e) =>
                        patch((d) => {
                          const education = [...(d.education?.education ?? [])];
                          education[idx] = {
                            ...row,
                            specialization: e.target.value,
                          };
                          return {
                            ...d,
                            education: { ...d.education, education },
                          };
                        })
                      }
                    />
                  </label>
                  <label className={styles.field}>
                    <span className={styles.label}>Institution</span>
                    <input
                      className={styles.input}
                      value={row.institution}
                      onChange={(e) =>
                        patch((d) => {
                          const education = [...(d.education?.education ?? [])];
                          education[idx] = {
                            ...row,
                            institution: e.target.value,
                          };
                          return {
                            ...d,
                            education: { ...d.education, education },
                          };
                        })
                      }
                    />
                  </label>
                  <label className={styles.field}>
                    <span className={styles.label}>Year</span>
                    <input
                      type="number"
                      className={styles.input}
                      value={row.year}
                      onChange={(e) =>
                        patch((d) => {
                          const education = [...(d.education?.education ?? [])];
                          education[idx] = {
                            ...row,
                            year: Number(e.target.value),
                          };
                          return {
                            ...d,
                            education: { ...d.education, education },
                          };
                        })
                      }
                    />
                  </label>
                </div>
                <label className={styles.field}>
                  <span className={styles.label}>Grade</span>
                  <input
                    className={styles.input}
                    value={row.grade ?? ""}
                    onChange={(e) =>
                      patch((d) => {
                        const education = [...(d.education?.education ?? [])];
                        education[idx] = { ...row, grade: e.target.value };
                        return {
                          ...d,
                          education: { ...d.education, education },
                        };
                      })
                    }
                  />
                </label>
              </div>
            ))}

            <div className={styles.repeaterHead}>
              <span>Certifications</span>
              <button
                type="button"
                className={styles.btnGhost}
                onClick={() =>
                  patch((d) => ({
                    ...d,
                    education: {
                      ...d.education,
                      certifications: [
                        ...(d.education?.certifications ?? []),
                        { name: "" },
                      ],
                    },
                  }))
                }
              >
                Add certification
              </button>
            </div>
            {(draft.education?.certifications ?? []).map((row, idx) => (
              <div key={idx} className={styles.repeater}>
                <label className={styles.field}>
                  <span className={styles.label}>Name</span>
                  <input
                    className={styles.input}
                    value={row.name}
                    onChange={(e) =>
                      patch((d) => {
                        const certifications = [
                          ...(d.education?.certifications ?? []),
                        ];
                        certifications[idx] = { ...row, name: e.target.value };
                        return {
                          ...d,
                          education: { ...d.education, certifications },
                        };
                      })
                    }
                  />
                </label>
              </div>
            ))}
          </>
        ) : null}

        {step === 4 ? (
          <>
            <ChipInput
              label="Key skills"
              values={draft.skills?.skills ?? []}
              suggestions={skillSuggestions}
              placeholder="Type a skill and press Enter"
              onChange={(skills) =>
                patch((d) => ({ ...d, skills: { ...d.skills, skills } }))
              }
            />
            {errors.skills ? <p className={styles.error}>{errors.skills}</p> : null}
            <ChipInput
              label="Languages"
              values={draft.skills?.languages ?? []}
              suggestions={[
                "English",
                "Hindi",
                "Spanish",
                "French",
                "German",
                "Portuguese",
              ]}
              onChange={(languages) =>
                patch((d) => ({ ...d, skills: { ...d.skills, languages } }))
              }
            />
            <label className={styles.field}>
              <span className={styles.label}>LinkedIn</span>
              <input
                className={styles.input}
                value={draft.skills?.linkedinUrl ?? ""}
                onChange={(e) =>
                  patch((d) => ({
                    ...d,
                    skills: { ...d.skills, linkedinUrl: e.target.value },
                  }))
                }
              />
              {errors.linkedinUrl ? (
                <p className={styles.error}>{errors.linkedinUrl}</p>
              ) : null}
            </label>
            <label className={styles.field}>
              <span className={styles.label}>GitHub</span>
              <input
                className={styles.input}
                value={draft.skills?.githubUrl ?? ""}
                onChange={(e) =>
                  patch((d) => ({
                    ...d,
                    skills: { ...d.skills, githubUrl: e.target.value },
                  }))
                }
              />
            </label>
            <label className={styles.field}>
              <span className={styles.label}>Portfolio</span>
              <input
                className={styles.input}
                value={draft.skills?.portfolioUrl ?? ""}
                onChange={(e) =>
                  patch((d) => ({
                    ...d,
                    skills: { ...d.skills, portfolioUrl: e.target.value },
                  }))
                }
              />
            </label>
          </>
        ) : null}

        {step === 5 ? (
          <>
            {(job.screeningQuestions ?? []).map((q) => {
              const val = getAnswer(q.id);
              const err = errors[`q_${q.id}`];
              return (
                <div key={q.id} className={styles.field}>
                  <span className={styles.label}>
                    {q.label}
                    {q.required ? " *" : ""}
                  </span>
                  {q.type === "text" ? (
                    <input
                      id={`q_${q.id}`}
                      name={`q_${q.id}`}
                      className={styles.input}
                      value={typeof val === "string" ? val : ""}
                      onChange={(e) => setAnswer(q.id, e.target.value)}
                    />
                  ) : null}
                  {q.type === "number" ? (
                    <input
                      id={`q_${q.id}`}
                      type="number"
                      className={styles.input}
                      value={typeof val === "number" ? val : ""}
                      onChange={(e) => setAnswer(q.id, Number(e.target.value))}
                    />
                  ) : null}
                  {q.type === "yesno" ? (
                    <div className={styles.radioRow}>
                      <label>
                        <input
                          type="radio"
                          name={`q_${q.id}`}
                          checked={val === true}
                          onChange={() => setAnswer(q.id, true)}
                        />{" "}
                        Yes
                      </label>
                      <label>
                        <input
                          type="radio"
                          name={`q_${q.id}`}
                          checked={val === false}
                          onChange={() => setAnswer(q.id, false)}
                        />{" "}
                        No
                      </label>
                    </div>
                  ) : null}
                  {q.type === "single" ? (
                    <select
                      id={`q_${q.id}`}
                      className={styles.select}
                      value={typeof val === "string" ? val : ""}
                      onChange={(e) => setAnswer(q.id, e.target.value)}
                    >
                      <option value="">Select</option>
                      {(q.options ?? []).map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  ) : null}
                  {q.type === "multi" ? (
                    <div>
                      {(q.options ?? []).map((o) => {
                        const arr = Array.isArray(val) ? val : [];
                        return (
                          <label key={o} className={styles.checkRow}>
                            <input
                              type="checkbox"
                              checked={arr.includes(o)}
                              onChange={(e) => {
                                const next = e.target.checked
                                  ? [...arr, o]
                                  : arr.filter((x) => x !== o);
                                setAnswer(q.id, next);
                              }}
                            />
                            {o}
                          </label>
                        );
                      })}
                    </div>
                  ) : null}
                  {err ? <p className={styles.error}>{err}</p> : null}
                </div>
              );
            })}

            <div className={styles.field}>
              <span className={styles.label}>
                Are you authorized to work in {job.country} without sponsorship? *
              </span>
              <div className={styles.radioRow}>
                <label>
                  <input
                    type="radio"
                    name="workAuthorized"
                    checked={draft.questions?.workAuthorized === true}
                    onChange={() =>
                      patch((d) => ({
                        ...d,
                        questions: { ...d.questions, workAuthorized: true },
                      }))
                    }
                  />{" "}
                  Yes
                </label>
                <label>
                  <input
                    type="radio"
                    name="workAuthorized"
                    checked={draft.questions?.workAuthorized === false}
                    onChange={() =>
                      patch((d) => ({
                        ...d,
                        questions: { ...d.questions, workAuthorized: false },
                      }))
                    }
                  />{" "}
                  No
                </label>
              </div>
              {errors.workAuthorized ? (
                <p className={styles.error}>{errors.workAuthorized}</p>
              ) : null}
            </div>

            <div className={styles.field}>
              <span className={styles.label}>Willing to relocate?</span>
              <div className={styles.radioRow}>
                <label>
                  <input
                    type="radio"
                    checked={draft.questions?.willingToRelocate === true}
                    onChange={() =>
                      patch((d) => ({
                        ...d,
                        questions: { ...d.questions, willingToRelocate: true },
                      }))
                    }
                  />{" "}
                  Yes
                </label>
                <label>
                  <input
                    type="radio"
                    checked={draft.questions?.willingToRelocate === false}
                    onChange={() =>
                      patch((d) => ({
                        ...d,
                        questions: { ...d.questions, willingToRelocate: false },
                      }))
                    }
                  />{" "}
                  No
                </label>
              </div>
            </div>

            <label className={styles.field}>
              <span className={styles.label}>Preferred work mode</span>
              <select
                className={styles.select}
                value={draft.questions?.preferredWorkMode ?? ""}
                onChange={(e) =>
                  patch((d) => ({
                    ...d,
                    questions: {
                      ...d.questions,
                      preferredWorkMode: e.target.value as
                        | "onsite"
                        | "hybrid"
                        | "remote",
                    },
                  }))
                }
              >
                <option value="">No preference</option>
                <option value="onsite">On-site</option>
                <option value="hybrid">Hybrid</option>
                <option value="remote">Remote</option>
              </select>
            </label>
          </>
        ) : null}

        {step === 6 ? (
          <>
            <label className={styles.field}>
              <span className={styles.label}>Cover letter (text)</span>
              <textarea
                className={styles.textarea}
                value={draft.documents?.coverLetterText ?? ""}
                onChange={(e) =>
                  patch((d) => ({
                    ...d,
                    documents: {
                      ...d.documents,
                      coverLetterText: e.target.value,
                    },
                  }))
                }
              />
            </label>
            <FileDropzone
              kind="coverLetter"
              label="Or upload a cover letter"
              value={draft.documents?.coverLetterFile}
              onChange={(meta) =>
                patch((d) => ({
                  ...d,
                  documents: {
                    ...d.documents,
                    coverLetterFile: meta ?? undefined,
                  },
                }))
              }
            />
            <div style={{ marginTop: 16 }}>
              <p className={styles.label}>
                Certificates / other (up to 5 files, 5MB each)
              </p>
              {(draft.documents?.otherFiles ?? []).map((f) => (
                <div key={f.uploadId} className={styles.fileRow}>
                  <span>{f.fileName}</span>
                  <button
                    type="button"
                    className={styles.btnGhost}
                    onClick={() =>
                      patch((d) => ({
                        ...d,
                        documents: {
                          ...d.documents,
                          otherFiles: (d.documents?.otherFiles ?? []).filter(
                            (x) => x.uploadId !== f.uploadId,
                          ),
                        },
                      }))
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
              {(draft.documents?.otherFiles?.length ?? 0) < 5 ? (
                <FileDropzone
                  kind="certificate"
                  label="Add file"
                  accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                  value={null}
                  onChange={(meta) => {
                    if (!meta) return;
                    patch((d) => ({
                      ...d,
                      documents: {
                        ...d.documents,
                        otherFiles: [
                          ...(d.documents?.otherFiles ?? []),
                          meta,
                        ].slice(0, 5),
                      },
                    }));
                  }}
                />
              ) : null}
              {errors.otherFiles ? (
                <p className={styles.error}>{errors.otherFiles}</p>
              ) : null}
            </div>
          </>
        ) : null}

        {step === 7 ? (
          <>
            <label className={styles.field}>
              <span className={styles.label}>How did you hear about us?</span>
              <select
                name="howDidYouHear"
                className={styles.select}
                value={draft.preferences?.howDidYouHear ?? ""}
                onChange={(e) =>
                  patch((d) => ({
                    ...d,
                    preferences: {
                      ...d.preferences,
                      howDidYouHear: e.target.value,
                    },
                  }))
                }
              >
                <option value="">Select</option>
                <option value="exl-careers">EXL careers site</option>
                <option value="linkedin">LinkedIn</option>
                <option value="referral">Employee referral</option>
                <option value="job-board">Job board</option>
                <option value="other">Other</option>
              </select>
              {errors.howDidYouHear ? (
                <p className={styles.error}>{errors.howDidYouHear}</p>
              ) : null}
            </label>
            <label className={styles.field}>
              <span className={styles.label}>Employee referral ID (optional)</span>
              <input
                className={styles.input}
                value={draft.preferences?.referralId ?? ""}
                onChange={(e) =>
                  patch((d) => ({
                    ...d,
                    preferences: {
                      ...d.preferences,
                      referralId: e.target.value,
                    },
                  }))
                }
              />
            </label>
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={Boolean(draft.preferences?.jobAlertEmail)}
                onChange={(e) =>
                  patch((d) => ({
                    ...d,
                    preferences: {
                      ...d.preferences,
                      jobAlertEmail: e.target.checked,
                    },
                  }))
                }
              />
              Email me about similar jobs
            </label>
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={Boolean(draft.preferences?.jobAlertPush)}
                onChange={(e) =>
                  patch((d) => ({
                    ...d,
                    preferences: {
                      ...d.preferences,
                      jobAlertPush: e.target.checked,
                    },
                  }))
                }
              />
              Enable browser job alerts later (we’ll ask after submit)
            </label>
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={Boolean(draft.preferences?.aiScreeningOptOut)}
                onChange={(e) => {
                  writeAiOptOut(e.target.checked);
                  patch((d) => ({
                    ...d,
                    preferences: {
                      ...d.preferences,
                      aiScreeningOptOut: e.target.checked,
                    },
                  }));
                }}
              />
              Opt out of AI screening (honored by every automated step; does not
              affect your application)
            </label>
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={draft.preferences?.privacyConsent?.accepted === true}
                onChange={(e) =>
                  patch((d) => ({
                    ...d,
                    preferences: {
                      ...d.preferences,
                      privacyConsent: {
                        accepted: e.target.checked,
                        policyVersion: PRIVACY_POLICY_VERSION,
                        timestamp: e.target.checked
                          ? new Date().toISOString()
                          : "",
                      },
                    },
                  }))
                }
              />
              <span>
                I have read and agree to the{" "}
                <a href={privacyNoticeUrl} target="_blank" rel="noreferrer">
                  Privacy Notice
                </a>{" "}
                (version {PRIVACY_POLICY_VERSION}) *
              </span>
            </label>
            {errors.privacyConsent || errors.accepted ? (
              <p className={styles.error}>
                {errors.privacyConsent || errors.accepted}
              </p>
            ) : null}
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={draft.preferences?.impersonationAck === true}
                onChange={(e) =>
                  patch((d) => ({
                    ...d,
                    preferences: {
                      ...d.preferences,
                      impersonationAck: e.target.checked,
                    },
                  }))
                }
              />
              I acknowledge the application and interview impersonation warning *
            </label>
            {errors.impersonationAck ? (
              <p className={styles.error}>{errors.impersonationAck}</p>
            ) : null}
            <label className={styles.field}>
              <span className={styles.label}>
                Accommodation request (optional)
              </span>
              <textarea
                className={styles.textarea}
                value={draft.preferences?.accommodationRequest ?? ""}
                onChange={(e) =>
                  patch((d) => ({
                    ...d,
                    preferences: {
                      ...d.preferences,
                      accommodationRequest: e.target.value,
                    },
                  }))
                }
              />
            </label>
            <p className={styles.hint}>
              We do not collect date of birth, gender, religion, or photo in this
              flow.
            </p>
          </>
        ) : null}

        {step === 8 ? (
          <>
            {/* Honeypot — obscure name so browsers/password managers skip it */}
            <div className="exlc-sr-only" aria-hidden="true">
              <label>
                Company fax
                <input
                  type="text"
                  name="exlc_hp_fax"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </label>
            </div>
            {(
              [
                [
                  1,
                  "Resume & basics",
                  [
                    ["Resume", draft.basics?.resume?.fileName ?? "—"],
                    [
                      "Name",
                      `${draft.basics?.firstName ?? ""} ${draft.basics?.lastName ?? ""}`.trim() ||
                        "—",
                    ],
                    ["Email", draft.basics?.email ?? "—"],
                    [
                      "Mobile",
                      draft.basics?.mobileE164 ||
                        draft.basics?.mobileNational ||
                        "—",
                    ],
                    ["Location", draft.basics?.currentLocation ?? "—"],
                  ],
                ],
                [
                  2,
                  "Experience",
                  [
                    ["Level", draft.experience?.level ?? "—"],
                    [
                      "Total experience",
                      `${draft.experience?.totalYears ?? 0}y ${draft.experience?.totalMonths ?? 0}m`,
                    ],
                    ["Current company", draft.experience?.currentCompany || "—"],
                    [
                      "Designation",
                      draft.experience?.currentDesignation || "—",
                    ],
                    [
                      "Expected CTC",
                      draft.experience?.expectedCtc
                        ? `${draft.experience.expectedCtc} ${draft.experience.ctcCurrency ?? ""}`.trim()
                        : "—",
                    ],
                    [
                      "Notice",
                      draft.experience?.noticePeriod
                        ? `${draft.experience.noticePeriod}${draft.experience.noticePeriod === "immediate" ? "" : " days"}`
                        : "—",
                    ],
                  ],
                ],
                [
                  3,
                  "Education",
                  [
                    [
                      "Highest qualification",
                      draft.education?.highestQualification ?? "—",
                    ],
                    [
                      "Schools",
                      (draft.education?.education ?? [])
                        .map(
                          (e) =>
                            `${e.degree}${e.institution ? ` · ${e.institution}` : ""}${e.year ? ` (${e.year})` : ""}`,
                        )
                        .join("; ") || "—",
                    ],
                    [
                      "Certifications",
                      (draft.education?.certifications ?? [])
                        .map((c) => c.name)
                        .join(", ") || "—",
                    ],
                  ],
                ],
                [
                  4,
                  "Skills",
                  [
                    [
                      "Skills",
                      (draft.skills?.skills ?? []).join(", ") || "—",
                    ],
                    [
                      "Languages",
                      (draft.skills?.languages ?? []).join(", ") || "—",
                    ],
                    ["LinkedIn", draft.skills?.linkedinUrl || "—"],
                    ["GitHub", draft.skills?.githubUrl || "—"],
                  ],
                ],
                [
                  5,
                  "Job questions",
                  [
                    [
                      "Work authorized",
                      draft.questions?.workAuthorized ? "Yes" : "No",
                    ],
                    [
                      "Willing to relocate",
                      draft.questions?.willingToRelocate ? "Yes" : "No",
                    ],
                    [
                      "Preferred mode",
                      draft.questions?.preferredWorkMode ?? "—",
                    ],
                    [
                      "Screening answers",
                      (draft.questions?.answers ?? [])
                        .map((a) => {
                          const q = job.screeningQuestions?.find(
                            (sq) => sq.id === a.questionId,
                          );
                          return `${q?.label ?? a.questionId}: ${String(a.value)}`;
                        })
                        .join(" · ") || "—",
                    ],
                  ],
                ],
                [
                  6,
                  "Documents",
                  [
                    [
                      "Cover letter",
                      draft.documents?.coverLetterText
                        ? draft.documents.coverLetterText.slice(0, 180) +
                          (draft.documents.coverLetterText.length > 180
                            ? "…"
                            : "")
                        : "—",
                    ],
                    [
                      "Other files",
                      (draft.documents?.otherFiles ?? [])
                        .map((f) => f.fileName)
                        .join(", ") || "None",
                    ],
                  ],
                ],
                [
                  7,
                  "Preferences",
                  [
                    [
                      "How did you hear",
                      draft.preferences?.howDidYouHear ?? "—",
                    ],
                    [
                      "Job alerts (email)",
                      draft.preferences?.jobAlertEmail ? "Yes" : "No",
                    ],
                    [
                      "AI screening opt-out",
                      draft.preferences?.aiScreeningOptOut ? "Yes" : "No",
                    ],
                    [
                      "Privacy consent",
                      draft.preferences?.privacyConsent?.accepted
                        ? "Accepted"
                        : "Not accepted",
                    ],
                    [
                      "Impersonation ack",
                      draft.preferences?.impersonationAck ? "Yes" : "No",
                    ],
                  ],
                ],
              ] as const
            ).map(([s, label, rows]) => (
              <div key={s} className={styles.reviewBlock}>
                <div className={styles.reviewHead}>
                  <h3>{label}</h3>
                  <button
                    type="button"
                    className={styles.editLink}
                    onClick={() => patch((d) => ({ ...d, step: s }))}
                  >
                    Edit
                  </button>
                </div>
                <dl className={styles.reviewList}>
                  {rows.map(([k, v]) => (
                    <div key={k} className={styles.reviewRow}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
            <TurnstileWidget onToken={setTurnstileToken} />
          </>
        ) : null}

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.btnGhost}
            onClick={goBack}
            disabled={step === 1 || submitting}
          >
            Back
          </button>
          {step < 8 ? (
            <button type="button" className={styles.btnPrimary} onClick={goNext}>
              Continue
            </button>
          ) : (
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={() => void submit()}
              disabled={submitting}
            >
              {submitting ? "Submitting…" : "Submit application"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
