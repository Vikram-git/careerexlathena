import type { Metadata } from "next";
import Link from "next/link";
import { HeroKgStage } from "@/components/careers/HeroKgStage";
import home from "@/content/home.json";
import styles from "./home.module.css";

export const metadata: Metadata = {
  title: "ExlAthena — Supply Chain & Manufacturing Decision Intelligence",
  description: home.hero.copy,
};

export default function HomePage() {
  return (
    <div className={styles.root}>
      <section className={styles.hero} aria-labelledby="home-hero-title">
        <div className={styles.container}>
          <div className={styles.heroGrid}>
            <div>
              <p className={styles.kicker}>
                <span className={styles.kickerDot} aria-hidden="true" />
                {home.hero.kicker}
              </p>
              <p className={styles.brand}>
                Exl<span>Athena</span>
              </p>
              <h1 id="home-hero-title" className={styles.title}>
                {home.hero.title}
              </h1>
              <p className={styles.copy}>{home.hero.copy}</p>
              <div className={styles.actions}>
                <Link href={home.hero.primaryCta.href} className={styles.btnPrimary}>
                  {home.hero.primaryCta.label}
                </Link>
                <Link href={home.hero.secondaryCta.href} className={styles.btnGhost}>
                  {home.hero.secondaryCta.label}
                </Link>
              </div>
            </div>
            <div className={styles.visual}>
              <HeroKgStage />
            </div>
          </div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="home-pillars">
        <div className={styles.container}>
          <div className={styles.sectionHead}>
            <p className={styles.eyebrow}>Enterprise operating model</p>
            <h2 id="home-pillars" className={styles.sectionTitle}>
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

      <section className={styles.sectionInk} aria-labelledby="home-cta">
        <div className={styles.container}>
          <div className={styles.ctaInner}>
            <p className={styles.eyebrow}>Next step</p>
            <h2 id="home-cta">{home.cta.title}</h2>
            <p>{home.cta.body}</p>
            <div className={styles.actions}>
              <Link href={home.cta.primary.href} className={styles.btnPrimary}>
                {home.cta.primary.label}
              </Link>
              <Link href={home.cta.secondary.href} className={styles.btnGhost}>
                {home.cta.secondary.label}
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
