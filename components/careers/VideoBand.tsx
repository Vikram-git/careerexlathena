import Link from "next/link";
import type { CareersContent } from "@/lib/content";
import styles from "./VideoBand.module.css";

type VideoBandProps = {
  content: CareersContent["videoBand"];
};

export function VideoBand({ content }: VideoBandProps) {
  return (
    <section className={styles.section} aria-label={content.alt} data-aos="fade-up">
      <div className={styles.inner}>
        <p className={styles.copy}>
          Ready to build on the graph? Explore open roles across our hubs.
        </p>
        <Link href={content.ctaHref} className={styles.cta}>
          {content.ctaLabel}
        </Link>
      </div>
    </section>
  );
}
