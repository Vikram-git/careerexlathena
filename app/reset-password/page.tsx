"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import styles from "@/components/auth/AuthForm.module.css";

function ResetInner() {
  const router = useRouter();
  const search = useSearchParams();
  const token = search.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const json = (await res.json()) as { error?: string };
    setBusy(false);
    if (!res.ok) {
      setError(json.error ?? "Reset failed");
      return;
    }
    router.push("/login");
  }

  return (
    <div className={styles.shell}>
      <h1 className={styles.title}>Reset password</h1>
      <form className={styles.form} onSubmit={(e) => void onSubmit(e)}>
        <label className={styles.label}>
          New password
          <input
            className={styles.input}
            type="password"
            minLength={8}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error ? <p className={styles.error}>{error}</p> : null}
        <button className={styles.btn} type="submit" disabled={busy || !token}>
          {busy ? "Saving…" : "Update password"}
        </button>
      </form>
      <p className={styles.links}>
        <Link href="/login">Back to login</Link>
      </p>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className={styles.shell}>Loading…</div>}>
      <ResetInner />
    </Suspense>
  );
}
