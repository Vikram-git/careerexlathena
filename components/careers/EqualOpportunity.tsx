import type { CareersContent } from "@/lib/content";
import styles from "./EqualOpportunity.module.css";

type EqualOpportunityProps = {
  content: CareersContent["equalOpportunity"];
  otherLinks: CareersContent["otherLinks"];
};

export function EqualOpportunity({
  content,
  otherLinks,
}: EqualOpportunityProps) {
  return (
    <section
      className={styles.section}
      data-aos="fade-up"
      aria-labelledby="exlc-eoe-heading"
    >
      <div className={styles.inner}>
        <h2 id="exlc-eoe-heading" className={styles.heading}>
          {content.heading}
        </h2>
        <div className={styles.body}>
          {content.paragraphs.map((p) => (
            <p key={p.slice(0, 32)}>{p}</p>
          ))}
          {otherLinks.length > 0 ? (
            <ul className={styles.links}>
              {otherLinks.map((link) => (
                <li key={link.href + link.label}>
                  <a href={link.href} className={styles.link}>
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </section>
  );
}
