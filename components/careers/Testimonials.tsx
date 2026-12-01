import type { CareersContent } from "@/lib/content";
import styles from "./Testimonials.module.css";

type TestimonialsProps = {
  content: CareersContent["testimonials"];
};

export function Testimonials({ content }: TestimonialsProps) {
  const item = content.items[0];
  return (
    <section
      id="testimonials"
      className={styles.section}
      data-aos="fade-up"
      aria-labelledby="exlc-testimonials-heading"
    >
      {content.backgroundVideo ? (
        <video
          className={styles.video}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden="true"
        >
          <source src={content.backgroundVideo} type="video/mp4" />
        </video>
      ) : (
        <div className={styles.video} aria-hidden="true" />
      )}
      <div className={styles.inner}>
        <p className={styles.eyebrow}>{content.eyebrow}</p>
        <h2 id="exlc-testimonials-heading" className={styles.heading}>
          {content.heading}
        </h2>
        {item ? (
          <>
            <blockquote className={styles.quote}>“{item.quote}”</blockquote>
            <p className={styles.meta}>
              <span className={styles.name}>{item.name}</span>
              {", "}
              <span className={styles.role}>{item.role}</span>
            </p>
          </>
        ) : null}
      </div>
    </section>
  );
}
