"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useMemo, useState } from "react";
import styles from "@/components/apply/apply.module.css";
import {
  checkPushCapability,
  subscribeToTopic,
} from "@/lib/push/client";
import { applicationTopic } from "@/lib/push/topics";

function SuccessInner() {
  const params = useParams<{ slug: string }>();
  const search = useSearchParams();
  const id = search.get("id") ?? "";
  const token = search.get("token") ?? "";
  const [showPushExplainer, setShowPushExplainer] = useState(false);
  const [pushStatus, setPushStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const trackerHref = useMemo(() => {
    if (!id || !token) return "/careers";
    return `/careers/application/${encodeURIComponent(id)}?token=${encodeURIComponent(token)}`;
  }, [id, token]);

  const requestPush = useCallback(async () => {
    if (!id) {
      setPushStatus(
        "Missing application id — open this page from your confirmation link.",
      );
      return;
    }
    const capability = checkPushCapability();
    if (!capability.ok) {
      setPushStatus(capability.reason);
      return;
    }
    setBusy(true);
    setPushStatus(null);
    try {
      await subscribeToTopic(applicationTopic(id));
      setPushStatus(
        "You’re subscribed. We’ll notify you when this application’s status changes.",
      );
    } catch (e) {
      setPushStatus(
        e instanceof Error ? e.message : "Could not enable notifications.",
      );
    } finally {
      setBusy(false);
    }
  }, [id]);

  async function copyTracker() {
    try {
      const url = `${window.location.origin}${trackerHref}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className={styles.shell}>
      <div className={styles.successBox}>
        <p className={styles.jobMeta}>You’re all set</p>
        <h1 className={styles.title}>Application submitted</h1>
        <p>Thank you for applying to ExlAthena.</p>
        <p>
          Application ID:{" "}
          <span className={styles.successId}>{id || "—"}</span>
        </p>

        <div className={styles.actions} style={{ marginTop: 20 }}>
          <Link href={trackerHref} className={styles.btnPrimary}>
            Open application tracker
          </Link>
          <button
            type="button"
            className={styles.btnGhost}
            onClick={() => void copyTracker()}
            disabled={!id || !token}
          >
            {copied ? "Link copied" : "Copy tracker link"}
          </button>
        </div>

        <h2 className={styles.panelTitle}>What happens next</h2>
        <ol style={{ lineHeight: 1.7, paddingLeft: 20 }}>
          <li>Save your tracker link — it is your secure status access.</li>
          <li>Our recruiting team reviews your full profile.</li>
          <li>
            Check progress anytime on your{" "}
            <Link href={trackerHref} style={{ color: "var(--exl-primary)" }}>
              application tracker
            </Link>
            .
          </li>
        </ol>

        {!showPushExplainer ? (
          <button
            type="button"
            className={styles.btnGhost}
            style={{ marginTop: 16 }}
            onClick={() => setShowPushExplainer(true)}
          >
            Get application status alerts
          </button>
        ) : (
          <div style={{ marginTop: 16 }}>
            <p className={styles.hint}>
              Enable notifications for status changes on this application. We
              only ask after you opt in — never on page load.
            </p>
            <button
              type="button"
              className={styles.btnPrimary}
              disabled={busy}
              onClick={() => void requestPush()}
            >
              {busy ? "Enabling…" : "Allow notifications"}
            </button>
          </div>
        )}
        {pushStatus ? (
          <p role="status" className={styles.hint} style={{ marginTop: 12 }}>
            {pushStatus}
          </p>
        ) : null}

        <p style={{ marginTop: 24 }}>
          <Link
            href={`/careers/jobs/${params.slug}`}
            style={{ color: "var(--exl-primary)" }}
          >
            Back to job
          </Link>
          {" · "}
          <Link
            href="/careers#opportunities"
            style={{ color: "var(--exl-primary)" }}
          >
            Browse more jobs
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function ApplySuccessPage() {
  return (
    <Suspense fallback={<div className={styles.shell}>Loading…</div>}>
      <SuccessInner />
    </Suspense>
  );
}
