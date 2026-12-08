"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AdminCandidateProfile } from "./AdminCandidateProfile";
import styles from "./apply.module.css";

type Props = {
  applicationId: string;
  token: string;
};

type StatusPayload = {
  status?: {
    status?: string;
    updatedAt?: string;
    history?: Array<{ status: string; at: string; note?: string }>;
  };
  jobTitle?: string;
  jobSlug?: string;
  candidate?: { firstName?: string; lastName?: string };
};

type AdminPayload = Parameters<
  typeof AdminCandidateProfile
>[0]["data"];

const PIPELINE = [
  "submitted",
  "under_review",
  "interview",
  "offer",
  "hired",
] as const;

function prettyStatus(s: string) {
  return s.replace(/_/g, " ");
}

export function ApplicationStatusClient({ applicationId, token }: Props) {
  const [mode, setMode] = useState<"loading" | "admin" | "candidate">(
    "loading",
  );
  const [adminData, setAdminData] = useState<AdminPayload | null>(null);
  const [data, setData] = useState<StatusPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [resolvedToken, setResolvedToken] = useState(token);

  useEffect(() => {
    if (token) {
      setResolvedToken(token);
      return;
    }
    try {
      const raw = sessionStorage.getItem(`exlc-app-receipt:${applicationId}`);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { token?: string };
      if (!parsed.token) return;
      setResolvedToken(parsed.token);
      const url = new URL(window.location.href);
      url.searchParams.set("token", parsed.token);
      window.history.replaceState({}, "", url.toString());
    } catch {
      /* ignore */
    }
  }, [applicationId, token]);

  const loadAdmin = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      const meRes = await fetch("/api/auth/me");
      if (!meRes.ok) {
        setMode("candidate");
        return false;
      }
      const me = (await meRes.json()) as {
        user?: { role?: string } | null;
      };
      const role = me.user?.role;
      if (role !== "admin" && role !== "recruiter") {
        setMode("candidate");
        return false;
      }
      const res = await fetch(
        `/api/admin/applications/${encodeURIComponent(applicationId)}`,
      );
      const json = (await res.json()) as AdminPayload & { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Unable to load candidate profile");
        setMode("admin");
        setAdminData(null);
        return true;
      }
      setAdminData(json);
      setMode("admin");
      return true;
    } catch {
      setMode("candidate");
      return false;
    } finally {
      setRefreshing(false);
    }
  }, [applicationId]);

  const loadCandidate = useCallback(async () => {
    if (!resolvedToken) {
      setError(
        "Open this page from your confirmation tracker link (it includes ?token=…), or log in as admin/recruiter to view the full candidate profile.",
      );
      setData(null);
      return;
    }
    setRefreshing(true);
    try {
      const res = await fetch(
        `/api/applications/${encodeURIComponent(applicationId)}?token=${encodeURIComponent(resolvedToken)}`,
      );
      const json = (await res.json()) as StatusPayload & { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Unable to load status");
        setData(null);
        return;
      }
      setError(null);
      setData(json);
    } catch {
      setError("Network error while loading status.");
    } finally {
      setRefreshing(false);
    }
  }, [applicationId, resolvedToken]);

  useEffect(() => {
    void (async () => {
      const isAdmin = await loadAdmin();
      if (!isAdmin) {
        await loadCandidate();
      }
    })();
  }, [loadAdmin, loadCandidate]);

  const current = data?.status?.status ?? "unknown";
  const history = data?.status?.history ?? [];
  const activeIdx = PIPELINE.findIndex((s) => s === current);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  if (mode === "loading") {
    return (
      <div className={styles.shell}>
        <div className={styles.successBox}>
          <p>Loading application…</p>
        </div>
      </div>
    );
  }

  if (mode === "admin") {
    return (
      <div className={styles.shell}>
        {error && !adminData ? (
          <div className={styles.successBox}>
            <p className={styles.error} role="alert">
              {error}
            </p>
            <p className={styles.successFooterLinks}>
              <Link href="/admin">Back to admin</Link>
              {" · "}
              <Link href="/login">Log in</Link>
            </p>
          </div>
        ) : null}
        {adminData ? (
          <AdminCandidateProfile
            data={adminData}
            refreshing={refreshing}
            onRefresh={() => void loadAdmin()}
          />
        ) : null}
      </div>
    );
  }

  return (
    <div className={styles.shell}>
      <div className={styles.successBox}>
        <p className={styles.jobMeta}>Application tracker</p>
        <h1 className={styles.title}>Application status</h1>
        <p>
          Application ID:{" "}
          <strong className={styles.successId}>{applicationId}</strong>
        </p>
        {data?.jobTitle ? (
          <p className={styles.hint}>
            Role:{" "}
            {data.jobSlug ? (
              <Link href={`/careers/jobs/${data.jobSlug}`}>{data.jobTitle}</Link>
            ) : (
              data.jobTitle
            )}
          </p>
        ) : null}

        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}

        {!error && !data ? <p>Loading status…</p> : null}

        {data ? (
          <>
            <p style={{ margin: "16px 0 0", textTransform: "capitalize" }}>
              Current status:{" "}
              <strong style={{ color: "#1b4f82" }}>
                {prettyStatus(current)}
              </strong>
            </p>
            {data.status?.updatedAt ? (
              <p className={styles.hint}>
                Updated {new Date(data.status.updatedAt).toLocaleString()}
              </p>
            ) : null}

            <ol className={styles.pipeline} aria-label="Hiring pipeline">
              {PIPELINE.map((step, i) => {
                const done = activeIdx >= 0 && i <= activeIdx;
                const active = step === current;
                return (
                  <li
                    key={step}
                    className={
                      active
                        ? styles.pipelineActive
                        : done
                          ? styles.pipelineDone
                          : styles.pipelineStep
                    }
                  >
                    {prettyStatus(step)}
                  </li>
                );
              })}
            </ol>

            <h2 className={styles.panelTitle}>Timeline</h2>
            {history.length === 0 ? (
              <p className={styles.hint}>No history yet.</p>
            ) : (
              <ol className={styles.timeline}>
                {[...history].reverse().map((h) => (
                  <li key={`${h.status}-${h.at}`}>
                    <strong style={{ textTransform: "capitalize" }}>
                      {prettyStatus(h.status)}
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

            <div className={styles.actions} style={{ marginTop: 28 }}>
              <button
                type="button"
                className={styles.btnGhost}
                onClick={() => void loadCandidate()}
                disabled={refreshing}
              >
                {refreshing ? "Refreshing…" : "Refresh"}
              </button>
              <button
                type="button"
                className={styles.btnPrimary}
                onClick={() => void copyLink()}
              >
                {copied ? "Link copied" : "Copy tracker link"}
              </button>
            </div>
            <p className={styles.hint} style={{ marginTop: 12 }}>
              Keep this link private — it is your secure access to this
              application.
            </p>
            <p className={styles.successFooterLinks}>
              <Link href="/careers#opportunities">Browse more jobs</Link>
              {" · "}
              <Link href="/careers/alerts">Job alerts</Link>
            </p>
          </>
        ) : (
          <p className={styles.successFooterLinks}>
            <Link href="/login">Admin / recruiter log in</Link>
            {" · "}
            <Link href="/careers">Back to careers</Link>
          </p>
        )}
      </div>
    </div>
  );
}
