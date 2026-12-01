import Link from "next/link";
import { formatExperience, formatPostedAgo } from "@/lib/jobs/search";
import type { Job } from "@/lib/jobs/types";
import styles from "./JobDetail.module.css";

type JobDetailViewProps = {
  job: Job;
};

export function JobDetailView({ job }: JobDetailViewProps) {
  return (
    <>
      <article className={styles.page}>
        <Link href="/careers#opportunities" className={styles.back}>
          ← Back to jobs
        </Link>
        <h1 className={styles.title}>{job.title}</h1>
        <div className={styles.meta}>
          <span className={styles.chip}>{job.department}</span>
          <span className={styles.chip}>{job.location}</span>
          <span className={styles.chip}>{job.country}</span>
          <span className={styles.chip}>{job.workMode}</span>
          <span className={styles.chip}>{job.employmentType}</span>
          <span className={styles.chip}>
            {formatExperience(job.experienceMinYears, job.experienceMaxYears)}
          </span>
          <span className={styles.chip}>{formatPostedAgo(job.postedAt)}</span>
        </div>

        {job.descriptionHtml ? (
          <section className={styles.section}>
            <h2>About the role</h2>
            <div dangerouslySetInnerHTML={{ __html: job.descriptionHtml }} />
          </section>
        ) : null}

        {job.responsibilities?.length ? (
          <section className={styles.section}>
            <h2>Responsibilities</h2>
            <ul>
              {job.responsibilities.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {job.requirements?.length ? (
          <section className={styles.section}>
            <h2>Requirements</h2>
            <ul>
              {job.requirements.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {job.skills.length ? (
          <section className={styles.section}>
            <h2>Skills</h2>
            <div className={styles.meta}>
              {job.skills.map((skill) => (
                <span key={skill} className={styles.chip}>
                  {skill}
                </span>
              ))}
            </div>
          </section>
        ) : null}
      </article>

      <div className={styles.stickyBar}>
        <p className={styles.stickyTitle}>{job.title}</p>
        <Link href={`/careers/jobs/${job.slug}/apply`} className={styles.apply}>
          Apply now
        </Link>
      </div>
    </>
  );
}
