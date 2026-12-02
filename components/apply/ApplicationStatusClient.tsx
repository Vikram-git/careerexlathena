"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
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
  const [data, setData] = useState<StatusPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!token) {
      setError("Add ?token= from your confirmation link to view status.");
      return;
    }
    setRefreshing(true);
    try {
      const res = await fetch(
        `/api/applications/${encodeURIComponent(applicationId)}?token=${encodeURIComponent(token)}`,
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
  }, [applicationId, token]);

  useEffect(() => {
    void load();
  }, [load]);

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

  return (
    <div className={styles.shell}>
      <p className={styles.jobMeta}>Application tracker</p>
      <h1 className={styles.title}>Application status</h1>
      <p>
        Application ID: <strong className={styles.successId}>{applicationId}</strong>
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
          <div className={styles.successBox} style={{ marginTop: 20 }}>
            <p style={{ margin: 0, textTransform: "capitalize" }}>
              Current status:{" "}
              <strong style={{ color: "var(--exl-primary)" }}>
                {prettyStatus(current)}
              </strong>
            </p>
            {data.status?.updatedAt ? (
              <p className={styles.hint} style={{ marginBottom: 0 }}>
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
          </div>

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
              onClick={() => void load()}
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
          <p style={{ marginTop: 20 }}>
            <Link href="/careers#opportunities">Browse more jobs</Link>
            {" · "}
            <Link href="/careers/alerts">Job alerts</Link>
          </p>
        </>
      ) : null}
    </div>
  );
}
