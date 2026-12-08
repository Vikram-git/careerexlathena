"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { CareersContent } from "@/lib/content";
import { allCountries } from "@/lib/content";
import { HeroKgStage } from "./HeroKgStage";
import styles from "./Hero.module.css";

type HeroProps = {
  content: CareersContent["hero"];
};

export function Hero({ content }: HeroProps) {
  const router = useRouter();
  const countries = allCountries();
  const [ready, setReady] = useState(false);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setReady(true));
    // Failsafe if CSS enter animations stall (background tabs / embedded browsers)
    const t = window.setTimeout(() => setShown(true), 1100);
    return () => {
      window.cancelAnimationFrame(id);
      window.clearTimeout(t);
    };
  }, []);

  return (
    <section
      className={`${styles.hero} ${ready ? styles.heroReady : ""} ${shown ? styles.heroShown : ""}`}
      aria-labelledby="exlc-hero-heading"
    >
      <div className={styles.inner}>
        <div className={styles.layout}>
          <div className={styles.copy}>
            <p className={styles.live}>
              <span className={styles.liveDot} />
              Hiring now · Kuala Lumpur · Chennai · Mumbai
            </p>

            <div className={styles.headingRow}>
              {content.eyebrowCaret ? (
                <span className={styles.caret} aria-hidden="true" />
              ) : null}
              <h1 id="exlc-hero-heading" className={styles.heading}>
                {content.heading}
              </h1>
            </div>
            <p className={styles.tagline}>{content.tagline}</p>

            <div className={styles.explore}>
              <label htmlFor="exlc-hero-country" className={styles.label}>
                {content.exploreLabel}
              </label>
              <div className={styles.selectWrap}>
                <select
                  id="exlc-hero-country"
                  className={styles.select}
                  defaultValue=""
                  onChange={(e) => {
                    const code = e.target.value;
                    if (!code) return;
                    router.push(`/careers?country=${code}#opportunities`);
                  }}
                >
                  <option value="" disabled>
                    {content.countryPlaceholder}
                  </option>
                  {countries.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <span className={styles.chevron} aria-hidden="true" />
              </div>
            </div>

            <a href="#opportunities" className={styles.scrollCue}>
              <span>View open roles</span>
              <span className={styles.scrollArrow} aria-hidden="true" />
            </a>
          </div>

          <div className={styles.visual}>
            <HeroKgStage />
          </div>
        </div>
      </div>
    </section>
  );
}
