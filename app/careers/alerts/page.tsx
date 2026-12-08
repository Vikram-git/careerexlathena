"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  checkPushCapability,
  subscribeToTopic,
} from "@/lib/push/client";
import { jobTopic } from "@/lib/push/topics";
import styles from "@/components/auth/AuthForm.module.css";

type Prefs = {
  email: string;
  country: string;
  department: string;
};

export default function AlertsPage() {
  const [email, setEmail] = useState("");
  const [country, setCountry] = useState("");
  const [department, setDepartment] = useState("");
  const [message, setMessage] = useState("");
  const [showPushExplainer, setShowPushExplainer] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [capabilityHint, setCapabilityHint] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("exlc-job-alert-prefs");
      if (!raw) return;
      const prefs = JSON.parse(raw) as Prefs;
      setEmail(prefs.email ?? "");
      setCountry(prefs.country ?? "");
      setDepartment(prefs.department ?? "");
    } catch {
      /* ignore */
    }
  }, []);

  const savePrefs = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      const prefs: Prefs = { email, country, department };
      try {
        window.localStorage.setItem(
          "exlc-job-alert-prefs",
          JSON.stringify(prefs),
        );
      } catch {
        /* ignore */
      }
      setMessage("Preferences saved on this device.");
      setShowPushExplainer(true);
      const cap = checkPushCapability();
      setCapabilityHint(cap.ok ? null : cap.reason);
    },
    [email, country, department],
  );

  const enablePush = useCallback(async () => {
    if (!country.trim() || !department.trim()) {
      setMessage("Choose a country code and department before enabling push.");
      return;
    }
    const cap = checkPushCapability();
    if (!cap.ok) {
      setMessage(cap.reason);
      return;
    }
    setPushBusy(true);
    setMessage("");
    try {
      const topic = jobTopic(country, department);
      await subscribeToTopic(topic);
      setMessage(`Push alerts enabled for ${topic}.`);
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Could not enable push alerts.",
      );
    } finally {
      setPushBusy(false);
    }
  }, [country, department]);

  return (
    <div className={styles.shell} style={{ maxWidth: 640 }}>
      <h1 className={styles.title}>Job alerts</h1>
      <p className={styles.sub}>
        Save preferences, then opt in to browser push for matching new roles.
        We never request notification permission on page load.
      </p>

      <form className={styles.form} onSubmit={savePrefs}>
        <label className={styles.label}>
          Email
          <input
            className={styles.input}
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className={styles.label}>
          Country code
          <input
            className={styles.input}
            value={country}
            onChange={(e) => setCountry(e.target.value.toUpperCase())}
            placeholder="US"
            maxLength={2}
            required
          />
        </label>
        <label className={styles.label}>
          Department
          <input
            className={styles.input}
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="Data Science"
            required
          />
        </label>
        <button type="submit" className={styles.btn}>
          Save preferences
        </button>
      </form>

      {showPushExplainer ? (
        <div className={styles.form} style={{ marginTop: 16 }}>
          <p className={styles.sub} style={{ marginBottom: 0 }}>
            Enable browser notifications for new roles matching{" "}
            <strong style={{ color: "#fff" }}>
              {country || "??"}/{department || "…"}
            </strong>
            . You’ll get a one-time permission prompt only if you continue.
          </p>
          {capabilityHint ? (
            <p className={styles.sub} role="status">
              {capabilityHint}
            </p>
          ) : null}
          <button
            type="button"
            className={styles.btn}
            disabled={pushBusy}
            onClick={() => void enablePush()}
          >
            {pushBusy ? "Enabling…" : "Enable push alerts"}
          </button>
        </div>
      ) : null}

      {message ? (
        <p className={styles.sub} role="status" style={{ marginTop: 16 }}>
          {message}
        </p>
      ) : null}
    </div>
  );
}
