import type { CareersContent } from "@/lib/content";
import type { JobFilters, JobIndexItem } from "@/lib/jobs/types";
import type { Taxonomy } from "@/components/jobs/FilterFields";
import { JobsSearchClient } from "@/components/jobs/JobsSearchClient";
import shared from "./shared.module.css";
import styles from "./Opportunities.module.css";

type OpportunitiesProps = {
  content: CareersContent["opportunities"];
  jobs: JobIndexItem[];
  taxonomy: Taxonomy;
  initialFilters: JobFilters;
};

export function Opportunities({
  content,
  jobs,
  taxonomy,
  initialFilters,
}: OpportunitiesProps) {
  return (
    <section
      id="opportunities"
      className={styles.section}
      data-aos="fade-up"
      aria-labelledby="exlc-opportunities-heading"
    >
      <div className={styles.header}>
        <p className={shared.eyebrow}>{content.eyebrow}</p>
        <h2 id="exlc-opportunities-heading" className={styles.heading}>
          {content.heading}
        </h2>
      </div>

      <JobsSearchClient
        embedded
        jobs={jobs}
        taxonomy={taxonomy}
        initialFilters={initialFilters}
      />
    </section>
  );
}
