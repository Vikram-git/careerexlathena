"use client";

import { useState } from "react";
import styles from "./contact.module.css";

const INTERESTS = [
  "Full platform overview",
  "Demand planning",
  "Inventory optimization",
  "Decision intelligence",
  "Master data",
  "Discovery workshop",
] as const;

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [interest, setInterest] =
    useState<(typeof INTERESTS)[number]>("Full platform overview");
  const [message, setMessage] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"kl" | "chennai" | "mumbai">("kl");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          company,
          interest,
          message,
          website: honeypot,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Submit failed");
        return;
      }
      setDone(true);
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.grid}>
        <section>
          <p className={styles.eyebrow}>Request demo</p>
          <h1 className={styles.title}>Request a demo</h1>
          <p className={styles.lead}>
            Book an ExlAthena demo or discovery workshop and see supply chain
            and manufacturing decision intelligence on your ERP, MES and
            logistics data.
          </p>

          {done ? (
            <div className={styles.card}>
              <h2 className={styles.cardTitle}>Request received</h2>
              <p>
                Thanks — we&apos;ll follow up shortly. Most engagements begin
                with a scoping conversation within days.
              </p>
            </div>
          ) : (
            <form className={styles.form} onSubmit={(e) => void onSubmit(e)}>
              <label className={styles.label}>
                Name
                <input
                  className={styles.input}
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label className={styles.label}>
                Work email
                <input
                  className={styles.input}
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label className={styles.label}>
                Company
                <input
                  className={styles.input}
                  required
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                />
              </label>
              <label className={styles.label}>
                Interest
                <select
                  className={styles.input}
                  value={interest}
                  onChange={(e) =>
                    setInterest(e.target.value as (typeof INTERESTS)[number])
                  }
                >
                  {INTERESTS.map((i) => (
                    <option key={i} value={i}>
                      {i}
                    </option>
                  ))}
                </select>
              </label>
              <label className={styles.label}>
                Message
                <textarea
                  className={styles.textarea}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </label>
              <input
                className={styles.hp}
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                aria-hidden="true"
              />
              {error ? <p className={styles.error}>{error}</p> : null}
              <button className={styles.btn} type="submit" disabled={busy}>
                {busy ? "Submitting…" : "Submit request"}
              </button>
            </form>
          )}
        </section>

        <aside className={styles.aside}>
          <div className={styles.card}>
            <h2 className={styles.cardTitle}>Direct contact</h2>
            <p>
              <a href="mailto:info@exlathena.com">info@exlathena.com</a>
            </p>
            <p>
              <a
                href="https://www.linkedin.com/company/exlathena"
                rel="noopener noreferrer"
              >
                LinkedIn
              </a>
            </p>
            <p>
              <a href="/login">Log in</a>
            </p>
            <p>Malaysia · +60 12-405 2005</p>
            <p>India · +91 94883 15816</p>
          </div>

          <div className={styles.card}>
            <h2 className={styles.cardTitle}>Locations</h2>
            <div className={styles.tabs}>
              {(
                [
                  ["kl", "Kuala Lumpur"],
                  ["chennai", "Chennai"],
                  ["mumbai", "Mumbai"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={tab === id ? styles.tabActive : styles.tab}
                  onClick={() => setTab(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            {tab === "kl" ? (
              <p>
                Unit 21-01, Level 21, Mercu Aspire KL Eco City, No.3 Jalan
                Bangsar, 59200 W.P. Kuala Lumpur, Malaysia.{" "}
                <a
                  href="https://maps.google.com/?q=Mercu+Aspire+KL+Eco+City"
                  rel="noopener noreferrer"
                >
                  Open in Maps
                </a>
              </p>
            ) : null}
            {tab === "chennai" ? (
              <p>
                Chennai, India — ExlAthena engineering hub. Call +91 94883
                15816 for directions and visitor scheduling.
              </p>
            ) : null}
            {tab === "mumbai" ? (
              <p>
                Mumbai, India — solutions and customer engagement. Call +91
                94883 15816 for visit coordination.
              </p>
            ) : null}
          </div>

          <div className={styles.card}>
            <h2 className={styles.cardTitle}>What to expect</h2>
            <p>
              A discovery workshop maps your live objects — orders, BOM,
              routing, MES, suppliers — to L1→L5, then picks a first module.
            </p>
          </div>

          <div className={styles.card}>
            <h2 className={styles.cardTitle}>FAQ</h2>
            <details>
              <summary>What happens in an ExlAthena demo?</summary>
              <p>
                We walk a live decision loop on sample or anonymized extracts —
                demand, inventory, and next-best actions with evidence.
              </p>
            </details>
            <details>
              <summary>What is a discovery workshop?</summary>
              <p>
                Most engagements begin with a scoping conversation within days,
                followed by a workshop against real extracts from your ERP and
                MES.
              </p>
            </details>
          </div>
        </aside>
      </div>
    </div>
  );
}
