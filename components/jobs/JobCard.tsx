"use client";

import Link from "next/link";
import {
  formatExperience,
  formatPostedAgo,
} from "@/lib/jobs/search";
import type { JobIndexItem } from "@/lib/jobs/types";
import styles from "./jobs.module.css";

type JobCardProps = {
  job: JobIndexItem;
  saved: boolean;
  onToggleSave: () => void;
};

export function JobCard({ job, saved, onToggleSave }: JobCardProps) {
  return (
    <article className={styles.card}>
      <h2 className={styles.cardTitle}>
        <Link href={`/careers/jobs/${job.slug}`}>{job.title}</Link>
      </h2>
      <div className={styles.meta}>
        <span className={styles.chip}>{job.department}</span>
        <span className={styles.chip}>{job.location}</span>
        <span className={styles.chip}>{job.country}</span>
        <span className={styles.chip}>
          {formatExperience(job.experienceMinYears, job.experienceMaxYears)}
        </span>
        <span className={styles.chip}>{formatPostedAgo(job.postedAt)}</span>
      </div>
      <div className={styles.skills}>
        {job.skills.slice(0, 3).map((skill) => (
          <span key={skill} className={styles.chip}>
            {skill}
          </span>
        ))}
        {job.skills.length > 3 ? (
          <span className={styles.chipMore}>+{job.skills.length - 3}</span>
        ) : null}
      </div>
      <div className={styles.actions}>
        <Link
          href={`/careers/jobs/${job.slug}/apply`}
          className={styles.primaryBtn}
        >
          Apply
        </Link>
        <button
          type="button"
          className={saved ? `${styles.ghostBtn} ${styles.ghostBtnActive}` : styles.ghostBtn}
          onClick={onToggleSave}
          aria-pressed={saved}
        >
          {saved ? "Saved" : "Save"}
        </button>
      </div>
    </article>
  );
}
