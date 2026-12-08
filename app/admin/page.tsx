"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import styles from "@/components/auth/AuthForm.module.css";

type OutboxRow = {
  id: string;
  type: string;
  status: string;
  attempts: number;
  lastError?: string;
};

export default function AdminPage() {
  const [ok, setOk] = useState(false);
  const [pending, setPending] = useState<OutboxRow[]>([]);
  const [dead, setDead] = useState<OutboxRow[]>([]);
  const [demos, setDemos] = useState<Array<{ id: string; company?: string; email?: string }>>([]);
  const [apps, setApps] = useState<
    Array<{
      applicationId: string;
      jobTitle?: string;
      status?: string;
      candidate?: { email?: string; firstName?: string; lastName?: string };
    }>
  >([]);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const me = await fetch("/api/auth/me");
    if (me.status === 401) {
      window.location.href = "/login";
      return;
    }
    const json = (await me.json()) as { user?: { role?: string } };
    if (json.user?.role !== "admin" && json.user?.role !== "recruiter") {
      setError("Admin access required. Log in as admin@exlathena.com");
      return;
    }
    setOk(true);
    const box = await fetch("/api/admin/outbox");
    if (box.ok) {
      const data = (await box.json()) as {
        pending: OutboxRow[];
        dead: OutboxRow[];
      };
      setPending(data.pending ?? []);
      setDead(data.dead ?? []);
    }
    const d = await fetch("/api/admin/demos");
    if (d.ok) {
      const data = (await d.json()) as {
        items: Array<{ id: string; data?: { company?: string; email?: string } }>;
      };
      setDemos(
        (data.items ?? []).map((x) => ({
          id: x.id,
          company: x.data?.company,
          email: x.data?.email,
        })),
      );
    }
    const a = await fetch("/api/admin/applications");
    if (a.ok) {
      const data = (await a.json()) as {
        items: Array<{
          applicationId: string;
          jobTitle?: string;
          status?: string;
          candidate?: { email?: string; firstName?: string; lastName?: string };
        }>;
      };
      setApps(data.items ?? []);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (error) {
    return (
      <div className={styles.shell}>
        <h1 className={styles.title}>Admin</h1>
        <p className={styles.error}>{error}</p>
        <p className={styles.links}>
          <Link href="/login">Log in</Link>
        </p>
      </div>
    );
  }

  if (!ok) return <div className={styles.shell}>Loading admin…</div>;

  return (
    <div className={styles.shell} style={{ maxWidth: 880 }}>
      <h1 className={styles.title}>Recruiter admin</h1>
      <p className={styles.sub}>
        Demo requests, outbox health, and quick links.{" "}
        <Link href="/careers/recruiter">Application status console</Link>
      </p>

      <h2 className={styles.sub}>Applications ({apps.length})</h2>
      <ul>
        {apps.length === 0 ? <li>No applications yet.</li> : null}
        {apps.map((row) => (
          <li key={row.applicationId}>
            {row.jobTitle || row.applicationId} · {row.status} ·{" "}
            {row.candidate?.firstName} {row.candidate?.lastName} ·{" "}
            {row.candidate?.email}
            {" · "}
            <Link href={`/careers/application/${row.applicationId}`}>
              Open
            </Link>
          </li>
        ))}
      </ul>

      <h2 className={styles.sub}>Demo requests</h2>
      <ul>
        {demos.length === 0 ? <li>No demo requests yet.</li> : null}
        {demos.map((d) => (
          <li key={d.id}>
            {d.company || "—"} · {d.email || "—"} · {d.id}
          </li>
        ))}
      </ul>

      <h2 className={styles.sub}>Outbox pending ({pending.length})</h2>
      {pending.length === 0 ? (
        <p className={styles.sub}>No pending deliveries.</p>
      ) : (
        <p className={styles.sub}>
          Local deliveries need the mock webhook running:{" "}
          <code>node scripts/mock-company-webhook.mjs</code>
        </p>
      )}
      <ul>
        {pending.map((r) => (
          <li key={r.id}>
            {r.type} {r.id} · attempts {r.attempts}
            {r.lastError ? ` · ${r.lastError}` : ""}
            <button
              type="button"
              className={styles.btn}
              style={{ marginLeft: 8, minHeight: 32, padding: "0 12px" }}
              onClick={() => {
                void fetch("/api/admin/outbox/retry", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ id: r.id }),
                }).then(() => load());
              }}
            >
              Retry
            </button>
          </li>
        ))}
      </ul>

      <h2 className={styles.sub}>Outbox dead ({dead.length})</h2>
      <ul>
        {dead.length === 0 ? <li>None</li> : null}
        {dead.map((r) => (
          <li key={r.id}>
            {r.type} {r.id} · {r.lastError}
            <button
              type="button"
              className={styles.btn}
              style={{ marginLeft: 8, minHeight: 32, padding: "0 12px" }}
              onClick={() => {
                void fetch("/api/admin/outbox/retry", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ id: r.id }),
                }).then(() => load());
              }}
            >
              Retry
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
