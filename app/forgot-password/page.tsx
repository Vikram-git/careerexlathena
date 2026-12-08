"use client";

import Link from "next/link";
import { useState } from "react";
import styles from "@/components/auth/AuthForm.module.css";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);

  return (
    <div className={styles.shell}>
      <h1 className={styles.title}>Forgot password</h1>
      <p className={styles.sub}>
        Enter your email. If an account exists, we&apos;ll send a reset link
        (local demo prints the token in server logs when email is not configured).
      </p>
      {done ? (
        <p className={styles.sub}>If that email is registered, check your inbox.</p>
      ) : (
        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault();
            void fetch("/api/auth/forgot-password", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email }),
            }).finally(() => setDone(true));
          }}
        >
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
          <button className={styles.btn} type="submit">
            Send reset link
          </button>
        </form>
      )}
      <p className={styles.links}>
        <Link href="/login">Back to login</Link>
      </p>
    </div>
  );
}
