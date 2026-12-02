"use client";

import { useState, type FormEvent } from "react";
import styles from "@/components/apply/apply.module.css";

const STATUSES = [
  "submitted",
  "under_review",
  "interview",
  "offer",
  "hired",
  "rejected",
  "withdrawn",
] as const;

/**
 * Lightweight recruiter console for status updates.
 * Requires STATUS_UPDATE_SECRET when storage mode is not local.
 */
export default function RecruiterPage() {
  const [applicationId, setApplicationId] = useState("");
  const [status, setStatus] = useState<string>("under_review");
  const [note, setNote] = useState("");
  const [secret, setSecret] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch(
        `/api/applications/${encodeURIComponent(applicationId.trim())}/status`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status,
            note: note.trim() || undefined,
            secret: secret || undefined,
          }),
        },
      );
      const json = (await res.json()) as { error?: string; ok?: boolean };
      if (!res.ok) {
        setError(json.error ?? "Update failed");
        return;
      }
      setMessage(`Updated ${applicationId} → ${status}`);
      setNote("");
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.shell}>
      <h1 className={styles.title}>Recruiter status console</h1>
      <p className={styles.hint}>
        Update an application status to notify the candidate (push + email when
        configured). Keep this URL private.
      </p>
      <form className={styles.panel} onSubmit={(e) => void onSubmit(e)}>
        <label className={styles.label} htmlFor="app-id">
          Application ID
        </label>
        <input
          id="app-id"
          className={styles.input}
          value={applicationId}
          onChange={(e) => setApplicationId(e.target.value)}
          placeholder="EXL-2026-…"
          required
        />

        <label className={styles.label} htmlFor="status">
          New status
        </label>
        <select
          id="status"
          className={styles.select}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, " ")}
            </option>
          ))}
        </select>

        <label className={styles.label} htmlFor="note">
          Note (optional)
        </label>
        <textarea
          id="note"
          className={styles.textarea}
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Visible on the candidate timeline"
        />

        <label className={styles.label} htmlFor="secret">
          Status update secret
        </label>
        <input
          id="secret"
          className={styles.input}
          type="password"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          placeholder="STATUS_UPDATE_SECRET"
          autoComplete="off"
        />

        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
        {message ? (
          <p className={styles.hint} role="status">
            {message}
          </p>
        ) : null}

        <div className={styles.actions}>
          <button
            type="submit"
            className={styles.btnPrimary}
            disabled={busy || !applicationId.trim()}
          >
            {busy ? "Updating…" : "Update status"}
          </button>
        </div>
      </form>
    </div>
  );
}
