"use client";

import { useEffect, useState } from "react";
import type { CareersContent } from "@/lib/content";
import styles from "./Notices.module.css";

type NoticesProps = {
  content: CareersContent["notices"];
};

export function Notices({ content }: NoticesProps) {
  const aiNotice = content.find((n) => n.id === "ai-disclosure");
  const storageKey = aiNotice?.optOutStorageKey ?? "exlc-ai-screening-opt-out";
  const [optOut, setOptOut] = useState(false);

  useEffect(() => {
    try {
      setOptOut(window.localStorage.getItem(storageKey) === "1");
    } catch {
      /* ignore */
    }
  }, [storageKey]);

  return (
    <section
      className={styles.section}
      aria-label="Recruitment notices"
      data-aos="fade-up"
    >
      <div className={styles.list}>
        {content.map((notice) => (
          <article key={notice.id} className={styles.card}>
            <h3 className={styles.title}>{notice.title}</h3>
            <p className={styles.body}>{notice.body}</p>
            {notice.id === "ai-disclosure" && notice.optOutLabel ? (
              <label className={styles.optOut}>
                <input
                  type="checkbox"
                  checked={optOut}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setOptOut(next);
                    try {
                      window.localStorage.setItem(storageKey, next ? "1" : "0");
                    } catch {
                      /* ignore */
                    }
                  }}
                />
                <span>{notice.optOutLabel}</span>
              </label>
            ) : null}
          </article>
        ))}
      </div>
    </section>
  );
}
