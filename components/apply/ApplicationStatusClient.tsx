"use client";

import { useEffect, useState } from "react";
import styles from "./apply.module.css";

type Props = {
  applicationId: string;
  token: string;
};

export function ApplicationStatusClient({ applicationId, token }: Props) {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError("Add ?token= to view a secured status.");
      return;
    }
    void (async () => {
      const res = await fetch(
        `/api/applications/${encodeURIComponent(applicationId)}?token=${encodeURIComponent(token)}`,
      );
      const json = (await res.json()) as Record<string, unknown> & {
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Unable to load status");
        return;
      }
      setData(json);
    })();
  }, [applicationId, token]);

  const status = data?.status as { status?: string; history?: Array<{ status: string; at: string }> } | undefined;

  return (
    <div className={styles.shell}>
      <h1 className={styles.title}>Application status</h1>
      <p>
        Application ID: <strong>{applicationId}</strong>
      </p>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      {!error && !data ? <p>Loading…</p> : null}
      {data ? (
        <>
          <p>
            Current status:{" "}
            <strong>{status?.status ?? "unknown"}</strong>
          </p>
          <ol style={{ lineHeight: 1.7 }}>
            {(status?.history ?? []).map((h) => (
              <li key={h.at}>
                {h.status} — {new Date(h.at).toLocaleString()}
              </li>
            ))}
          </ol>
        </>
      ) : null}
    </div>
  );
}
