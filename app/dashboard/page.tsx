"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import styles from "@/components/auth/AuthForm.module.css";

type Me = {
  user: { name?: string; email: string; userId: string } | null;
  profile?: {
    skills?: string[];
    location?: string;
    phone?: string;
    linkedin?: string;
    github?: string;
    portfolio?: string;
  };
};

type AppRow = {
  applicationId: string;
  jobSlug?: string;
  jobTitle?: string;
  status: string;
  createdAt?: string;
};

export default function DashboardPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [skills, setSkills] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [github, setGithub] = useState("");
  const [portfolio, setPortfolio] = useState("");
  const [pushEmail, setPushEmail] = useState(true);
  const [pushWeb, setPushWeb] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [apps, setApps] = useState<AppRow[]>([]);

  function loadApps() {
    void fetch("/api/me/applications")
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((data: { items?: AppRow[] }) => setApps(data.items ?? []));
  }

  useEffect(() => {
    void fetch("/api/auth/me")
      .then(async (r) => {
        if (r.status === 401) {
          window.location.href = "/login";
          return null;
        }
        return (await r.json()) as Me;
      })
      .then((data) => {
        if (!data) return;
        setMe(data);
        setPhone(data.profile?.phone ?? "");
        setLocation(data.profile?.location ?? "");
        setSkills((data.profile?.skills ?? []).join(", "));
        setLinkedin(data.profile?.linkedin ?? "");
        setGithub(data.profile?.github ?? "");
        setPortfolio(data.profile?.portfolio ?? "");
      });
    loadApps();
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/auth/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        phone,
        location,
        linkedin,
        github,
        portfolio,
        skills: skills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      }),
    });
    setMsg(res.ok ? "Profile saved — Easy Apply will use these fields" : "Could not save profile");
  }

  async function withdraw(id: string) {
    const res = await fetch(`/api/applications/${encodeURIComponent(id)}/withdraw`, {
      method: "POST",
    });
    if (res.ok) loadApps();
  }

  if (!me?.user) {
    return <div className={styles.shell}>Loading dashboard…</div>;
  }

  const completeness = [
    me.user.name,
    me.user.email,
    phone,
    location,
    skills,
    linkedin || github || portfolio,
  ].filter(Boolean).length;
  const pct = Math.round((completeness / 6) * 100);

  return (
    <div className={styles.shell} style={{ maxWidth: 720 }}>
      <h1 className={styles.title}>Hi {me.user.name || "there"}</h1>
      <p className={styles.sub}>
        Profile completeness: <strong>{pct}%</strong> · {me.user.email}
      </p>
      <form className={styles.form} onSubmit={(e) => void saveProfile(e)}>
        <label className={styles.label}>
          Phone
          <input
            className={styles.input}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </label>
        <label className={styles.label}>
          Location
          <input
            className={styles.input}
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
        </label>
        <label className={styles.label}>
          Skills (comma separated)
          <input
            className={styles.input}
            value={skills}
            onChange={(e) => setSkills(e.target.value)}
          />
        </label>
        <label className={styles.label}>
          LinkedIn
          <input
            className={styles.input}
            value={linkedin}
            onChange={(e) => setLinkedin(e.target.value)}
          />
        </label>
        <label className={styles.label}>
          GitHub
          <input
            className={styles.input}
            value={github}
            onChange={(e) => setGithub(e.target.value)}
          />
        </label>
        <label className={styles.label}>
          Portfolio
          <input
            className={styles.input}
            value={portfolio}
            onChange={(e) => setPortfolio(e.target.value)}
          />
        </label>
        {msg ? <p className={styles.sub}>{msg}</p> : null}
        <button className={styles.btn} type="submit">
          Save profile
        </button>
      </form>

      <h2 className={styles.sub} style={{ marginTop: 28 }}>
        Your applications
      </h2>
      <ul style={{ paddingLeft: 18, lineHeight: 1.6 }}>
        {apps.length === 0 ? <li>No applications yet.</li> : null}
        {apps.map((a) => (
          <li key={a.applicationId}>
            <Link href={`/careers/application/${a.applicationId}`}>
              {a.jobTitle || a.jobSlug || a.applicationId}
            </Link>{" "}
            · {a.status}
            {a.status !== "withdrawn" && a.status !== "offer" ? (
              <>
                {" "}
                ·{" "}
                <button
                  type="button"
                  onClick={() => void withdraw(a.applicationId)}
                  style={{
                    background: "none",
                    border: 0,
                    padding: 0,
                    color: "inherit",
                    textDecoration: "underline",
                    cursor: "pointer",
                    font: "inherit",
                  }}
                >
                  Withdraw
                </button>
              </>
            ) : null}
          </li>
        ))}
      </ul>

      <h2 className={styles.sub} style={{ marginTop: 28 }}>
        Notifications
      </h2>
      <label className={styles.label}>
        <input
          type="checkbox"
          checked={pushEmail}
          onChange={(e) => setPushEmail(e.target.checked)}
        />{" "}
        Email status updates
      </label>
      <label className={styles.label}>
        <input
          type="checkbox"
          checked={pushWeb}
          onChange={(e) => setPushWeb(e.target.checked)}
        />{" "}
        Browser push (after you allow permission on a job alert)
      </label>

      <p className={styles.links}>
        <Link href="/careers#opportunities">Browse jobs</Link>
        {" · "}
        <button
          type="button"
          className={styles.links}
          style={{
            background: "none",
            border: 0,
            padding: 0,
            color: "inherit",
            cursor: "pointer",
            font: "inherit",
          }}
          onClick={() => {
            void fetch("/api/auth/logout", { method: "POST" }).then(() => {
              window.location.href = "/login";
            });
          }}
        >
          Log out
        </button>
      </p>
    </div>
  );
}
