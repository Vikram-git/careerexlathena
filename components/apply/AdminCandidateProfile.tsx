"use client";

import Link from "next/link";
import styles from "./apply.module.css";

type FileRow = {
  kind: string;
  fileName: string;
  url?: string;
};

type AdminPayload = {
  applicationId: string;
  status?: {
    status?: string;
    updatedAt?: string;
    history?: Array<{ status: string; at: string; note?: string }>;
  };
  resumeUrl?: string;
  resumeFileName?: string;
  application: {
    jobId?: string;
    jobSlug?: string;
    jobTitle?: string;
    createdAt?: string;
    aiScreeningOptOut?: boolean;
    candidate?: {
      firstName?: string;
      lastName?: string;
      email?: string;
      mobileE164?: string;
      currentLocation?: string;
    };
    experience?: Record<string, unknown>;
    education?: Record<string, unknown>;
    skills?: Record<string, unknown>;
    questions?: Record<string, unknown>;
    documents?: {
      coverLetterText?: string;
      files?: FileRow[];
    };
    preferences?: Record<string, unknown>;
  };
};

function pretty(s: string) {
  return s.replace(/_/g, " ");
}

function asText(v: unknown): string {
  if (v == null || v === "") return "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "number") return String(v);
  if (typeof v === "string") return v;
  if (Array.isArray(v)) {
    if (v.length === 0) return "—";
    if (v.every((x) => typeof x === "string" || typeof x === "number")) {
      return v.join(", ");
    }
    return v
      .map((item) => {
        if (item && typeof item === "object") {
          return Object.entries(item as Record<string, unknown>)
            .filter(([, val]) => val != null && val !== "")
            .map(([k, val]) => `${k}: ${String(val)}`)
            .join(" · ");
        }
        return String(item);
      })
      .filter(Boolean)
      .join("; ");
  }
  if (typeof v === "object") {
    return Object.entries(v as Record<string, unknown>)
      .filter(([, val]) => val != null && val !== "")
      .map(([k, val]) => `${k}: ${asText(val)}`)
      .join(" · ");
  }
  return String(v);
}

function Section({
  title,
  rows,
}: {
  title: string;
  rows: Array<[string, unknown]>;
}) {
  return (
    <div className={styles.reviewBlock}>
      <div className={styles.reviewHead}>
        <h3>{title}</h3>
      </div>
      <dl className={styles.reviewList}>
        {rows.map(([k, v]) => (
          <div key={k} className={styles.reviewRow}>
            <dt>{k}</dt>
            <dd>{asText(v)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function AdminCandidateProfile({
  data,
  onRefresh,
  refreshing,
}: {
  data: AdminPayload;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const app = data.application;
  const c = app.candidate ?? {};
  const exp = app.experience ?? {};
  const edu = app.education ?? {};
  const skills = app.skills ?? {};
  const questions = app.questions ?? {};
  const prefs = app.preferences ?? {};
  const current =
    typeof data.status === "object"
      ? (data.status.status ?? "submitted")
      : "submitted";
  const history =
    typeof data.status === "object" ? (data.status.history ?? []) : [];

  return (
    <div className={styles.successBox}>
      <p className={styles.jobMeta}>Recruiter · candidate profile</p>
      <h1 className={styles.title}>
        {`${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "Candidate"}
      </h1>
      <p>
        Application ID:{" "}
        <strong className={styles.successId}>{data.applicationId}</strong>
      </p>
      <p>
        Role:{" "}
        {app.jobSlug ? (
          <Link href={`/careers/jobs/${app.jobSlug}`}>
            {app.jobTitle || app.jobSlug}
          </Link>
        ) : (
          (app.jobTitle ?? "—")
        )}
      </p>
      <p>
        Status:{" "}
        <strong style={{ color: "#1b4f82", textTransform: "capitalize" }}>
          {pretty(current)}
        </strong>
        {data.status &&
        typeof data.status === "object" &&
        data.status.updatedAt ? (
          <span className={styles.hint}>
            {" "}
            · Updated {new Date(data.status.updatedAt).toLocaleString()}
          </span>
        ) : null}
      </p>

      <div className={styles.actions} style={{ marginTop: 8 }}>
        {data.resumeUrl ? (
          <a
            href={data.resumeUrl}
            className={styles.btnPrimary}
            target="_blank"
            rel="noreferrer"
          >
            View resume
            {data.resumeFileName ? ` (${data.resumeFileName})` : ""}
          </a>
        ) : (
          <span className={styles.hint}>No resume on file</span>
        )}
        <button
          type="button"
          className={styles.btnGhost}
          onClick={onRefresh}
          disabled={refreshing}
        >
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
        <Link href="/admin" className={styles.btnGhost}>
          Back to admin
        </Link>
        <Link href="/careers/recruiter" className={styles.btnGhost}>
          Update status
        </Link>
      </div>

      <Section
        title="Contact"
        rows={[
          ["Name", `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim()],
          ["Email", c.email],
          ["Mobile", c.mobileE164],
          ["Location", c.currentLocation],
          ["Submitted", app.createdAt],
          ["AI screening opt-out", app.aiScreeningOptOut],
        ]}
      />

      <Section
        title="Experience"
        rows={[
          ["Level", exp.level],
          [
            "Total experience",
            `${exp.totalYears ?? 0}y ${exp.totalMonths ?? 0}m`,
          ],
          ["Current company", exp.currentCompany],
          ["Designation", exp.currentDesignation],
          [
            "CTC",
            exp.currentCtc || exp.expectedCtc
              ? `current ${exp.currentCtc ?? "—"} / expected ${exp.expectedCtc ?? "—"} ${exp.ctcCurrency ?? ""}`.trim()
              : "—",
          ],
          ["Notice", exp.noticePeriod],
          ["History", exp.history],
        ]}
      />

      <Section
        title="Education"
        rows={[
          ["Highest qualification", edu.highestQualification],
          ["Education", edu.education],
          ["Certifications", edu.certifications],
        ]}
      />

      <Section
        title="Skills & links"
        rows={[
          ["Skills", skills.skills],
          ["Languages", skills.languages],
          ["LinkedIn", skills.linkedinUrl],
          ["GitHub", skills.githubUrl],
          ["Portfolio", skills.portfolioUrl],
        ]}
      />

      <Section
        title="Job questions"
        rows={[
          ["Work authorized", questions.workAuthorized],
          ["Willing to relocate", questions.willingToRelocate],
          ["Preferred mode", questions.preferredWorkMode],
          ["Screening answers", questions.answers],
        ]}
      />

      <Section
        title="Documents"
        rows={[
          ["Cover letter", app.documents?.coverLetterText],
          [
            "Files",
            (app.documents?.files ?? [])
              .map((f) => `${f.kind}: ${f.fileName}`)
              .join(", ") || "—",
          ],
        ]}
      />

      {(app.documents?.files ?? []).some((f) => f.url) ? (
        <div className={styles.reviewBlock}>
          <div className={styles.reviewHead}>
            <h3>Downloads</h3>
          </div>
          <ul className={styles.successList}>
            {(app.documents?.files ?? [])
              .filter((f) => f.url)
              .map((f) => (
                <li key={`${f.kind}-${f.fileName}`}>
                  <a href={f.url} target="_blank" rel="noreferrer">
                    {f.kind} — {f.fileName}
                  </a>
                </li>
              ))}
          </ul>
        </div>
      ) : null}

      <Section
        title="Preferences"
        rows={[
          ["How did you hear", prefs.howDidYouHear],
          ["Referral ID", prefs.referralId],
          ["Job alert email", prefs.jobAlertEmail],
          ["Job alert push", prefs.jobAlertPush],
          ["Accommodation", prefs.accommodationRequest],
          ["Impersonation ack", prefs.impersonationAck],
        ]}
      />

      <h2 className={styles.panelTitle}>Status timeline</h2>
      {history.length === 0 ? (
        <p className={styles.hint}>No history yet.</p>
      ) : (
        <ol className={styles.timeline}>
          {[...history].reverse().map((h) => (
            <li key={`${h.status}-${h.at}`}>
              <strong style={{ textTransform: "capitalize" }}>
                {pretty(h.status)}
              </strong>
              <span className={styles.hint}>
                {" "}
                — {new Date(h.at).toLocaleString()}
              </span>
              {h.note ? <p className={styles.hint}>{h.note}</p> : null}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
