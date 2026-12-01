"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useState } from "react";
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

  const requestPush = useCallback(async () => {
    if (!id) {
      setPushStatus("Missing application id — open this page from your confirmation link.");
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

  return (
    <div className={styles.shell}>
      <div className={styles.successBox}>
        <h1 className={styles.title}>Application submitted</h1>
        <p>Thank you for applying to ExlAthena.</p>
        <p>
          Application ID:{" "}
          <span className={styles.successId}>{id || "—"}</span>
        </p>
        <h2 className={styles.panelTitle}>What happens next</h2>
        <ol style={{ lineHeight: 1.7, paddingLeft: 20 }}>
          <li>You’ll receive an email confirmation shortly.</li>
          <li>Our recruiting team reviews your full profile.</li>
          <li>
            Status updates will appear on your{" "}
            <Link
              href={`/careers/application/${encodeURIComponent(id)}?token=${encodeURIComponent(token)}`}
              style={{ color: "var(--exl-primary)" }}
            >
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
              Enable notifications to hear about status changes for this
              application. We only ask after you opt in here — never on page
              load.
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
          <Link href="/careers#opportunities" style={{ color: "var(--exl-primary)" }}>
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
