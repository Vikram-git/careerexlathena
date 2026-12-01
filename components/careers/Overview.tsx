import type { CareersContent } from "@/lib/content";
import shared from "./shared.module.css";
import styles from "./Overview.module.css";

type OverviewProps = {
  content: CareersContent["overview"];
};

export function Overview({ content }: OverviewProps) {
  return (
    <section
      id="overview"
      className={styles.section}
      data-aos="fade-up"
      aria-labelledby="exlc-overview-heading"
    >
      <div className={styles.grid}>
        <div>
          <p className={shared.eyebrow}>{content.eyebrow}</p>
          <h2 id="exlc-overview-heading" className={styles.heading}>
            {content.heading}
          </h2>
        </div>
        <div className={styles.body}>
          {content.paragraphs.map((p) => (
            <p key={p.slice(0, 24)}>{p}</p>
          ))}
        </div>
      </div>
    </section>
  );
}
