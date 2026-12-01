import type { CareersContent } from "@/lib/content";
import shared from "./shared.module.css";
import styles from "./WhyExl.module.css";

type WhyExlProps = {
  content: CareersContent["whyExl"];
};

export function WhyExl({ content }: WhyExlProps) {
  return (
    <section
      id="why-exl"
      className={styles.section}
      data-aos="fade-up"
      aria-labelledby="exlc-why-heading"
    >
      <div className={styles.header}>
        <p className={shared.eyebrow}>{content.eyebrow}</p>
        <h2 id="exlc-why-heading" className="exlc-sr-only">
          Why EXL
        </h2>
      </div>
      <div className={styles.grid}>
        {content.cards.map((card) => (
          <article key={card.title} className={styles.card}>
            <h3 className={styles.title}>{card.title}</h3>
            <p className={styles.body}>{card.body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
