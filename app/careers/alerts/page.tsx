"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  checkPushCapability,
  subscribeToTopic,
} from "@/lib/push/client";
import { jobTopic } from "@/lib/push/topics";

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
    <div
      style={{
        maxWidth: "640px",
        margin: "0 auto",
        padding: "40px 24px",
        fontFamily: "var(--exl-font-sans)",
      }}
    >
      <h1 style={{ fontWeight: 300, fontSize: "36px" }}>Job alerts</h1>
      <p style={{ color: "var(--exl-tab)", lineHeight: 1.5 }}>
        Save preferences, then opt in to browser push for matching new roles.
        We never request notification permission on page load.
      </p>

      <form
        style={{ display: "grid", gap: "12px", marginTop: "24px" }}
        onSubmit={savePrefs}
      >
        <label>
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={{
              display: "block",
              width: "100%",
              marginTop: 6,
              minHeight: 44,
              padding: "8px 12px",
              border: "1px solid var(--exl-soft)",
            }}
          />
        </label>
        <label>
          Country code
          <input
            value={country}
            onChange={(e) => setCountry(e.target.value.toUpperCase())}
            placeholder="US"
            maxLength={2}
            required
            style={{
              display: "block",
              width: "100%",
              marginTop: 6,
              minHeight: 44,
              padding: "8px 12px",
              border: "1px solid var(--exl-soft)",
            }}
          />
        </label>
        <label>
          Department
          <input
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="Data Science"
            required
            style={{
              display: "block",
              width: "100%",
              marginTop: 6,
              minHeight: 44,
              padding: "8px 12px",
              border: "1px solid var(--exl-soft)",
            }}
          />
        </label>
        <button
          type="submit"
          style={{
            minHeight: 44,
            border: 0,
            background: "var(--exl-primary)",
            color: "#fff",
            textTransform: "uppercase",
            letterSpacing: "0.04em",
            fontWeight: 500,
            cursor: "pointer",
          }}
        >
          Save preferences
        </button>
      </form>

      {showPushExplainer ? (
        <div style={{ marginTop: 24 }}>
          <p style={{ color: "var(--exl-slate)", lineHeight: 1.5 }}>
            Enable browser notifications for new roles matching{" "}
            <strong>
              {country || "??"}/{department || "…"}
            </strong>
            . You’ll get a one-time permission prompt only if you continue.
          </p>
          {capabilityHint ? (
            <p role="status" style={{ color: "var(--exl-tab)", marginTop: 8 }}>
              {capabilityHint}
            </p>
          ) : null}
          <button
            type="button"
            disabled={pushBusy}
            onClick={() => void enablePush()}
            style={{
              marginTop: 12,
              minHeight: 44,
              padding: "0 20px",
              border: "1px solid var(--exl-primary)",
              background: "#fff",
              color: "var(--exl-primary)",
              textTransform: "uppercase",
              letterSpacing: "0.04em",
              fontWeight: 500,
              cursor: pushBusy ? "wait" : "pointer",
            }}
          >
            {pushBusy ? "Enabling…" : "Enable push alerts"}
          </button>
        </div>
      ) : null}

      {message ? (
        <p role="status" style={{ marginTop: 16, color: "var(--exl-slate)" }}>
          {message}
        </p>
      ) : null}
    </div>
  );
}
