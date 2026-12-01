import Image from "next/image";
import Link from "next/link";
import type { CareersContent } from "@/lib/content";
import styles from "./VideoBand.module.css";

type VideoBandProps = {
  content: CareersContent["videoBand"];
};

export function VideoBand({ content }: VideoBandProps) {
  return (
    <section className={styles.section} aria-label={content.alt} data-aos="fade-up">
      <div className={styles.picture}>
        <Image
          src={content.desktopImage}
          alt=""
          fill
          className={styles.img}
          sizes="100vw"
          priority={false}
        />
      </div>
      <div className={styles.overlay}>
        <Link href={content.ctaHref} className={styles.cta}>
          {content.ctaLabel}
        </Link>
      </div>
    </section>
  );
}
