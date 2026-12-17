import Link from "next/link";
import home from "@/content/home.json";
import styles from "@/app/home.module.css";

/** Previous homepage pillars + hiring CTA, now on the careers page. */
export function HomeCarryover() {
  return (
    <div className={styles.root}>
      <section className={styles.section} aria-labelledby="careers-pillars">
        <div className={styles.container}>
          <div className={styles.sectionHead}>
            <p className={styles.eyebrow}>Enterprise operating model</p>
            <h2 id="careers-pillars" className={styles.sectionTitle}>
              One brain. Every decision synchronized.
            </h2>
          </div>
          <div className={styles.pillarGrid}>
            {home.pillars.map((pillar) => (
              <article key={pillar.title} className={styles.pillar}>
                <em>{pillar.eyebrow}</em>
                <h3>{pillar.title}</h3>
                <p>{pillar.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.sectionInk} aria-labelledby="careers-home-cta">
        <div className={styles.container}>
          <div className={styles.ctaInner}>
            <p className={styles.eyebrow}>Next step</p>
            <h2 id="careers-home-cta">{home.cta.title}</h2>
            <p>{home.cta.body}</p>
            <div className={styles.actions}>
              <Link href="/careers#opportunities" className={styles.btnPrimary}>
                See open roles
              </Link>
              <Link href={home.cta.primary.href} className={styles.btnGhost}>
                {home.cta.primary.label}
              </Link>
              <Link href="/blog" className={styles.btnGhost}>
                Read the blog
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
