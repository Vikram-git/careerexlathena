"use client";

import Slider from "react-slick";
import type { CareersContent } from "@/lib/content";
import styles from "./BeWhoYouAre.module.css";
import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";

type BeWhoYouAreProps = {
  content: CareersContent["beWhoYouAre"];
};

/** Slick config matched to Phase 0 extract (fade hero carousel family). */
const SLICK_SETTINGS = {
  accessibility: true,
  arrows: false,
  autoplay: true,
  autoplaySpeed: 10000,
  cssEase: "cubic-bezier(0.87, 0.03, 0.41, 0.9)",
  dots: true,
  fade: true,
  infinite: true,
  slidesToShow: 1,
  slidesToScroll: 1,
  speed: 800,
  pauseOnHover: true,
  pauseOnFocus: true,
  responsive: [{ breakpoint: 480, settings: { dots: false } }],
};

export function BeWhoYouAre({ content }: BeWhoYouAreProps) {
  return (
    <section
      className={styles.section}
      aria-label="Be who you are"
      data-aos="fade-up"
    >
      <Slider {...SLICK_SETTINGS} className={styles.slider}>
        {content.slides.map((slide, index) => (
          <div key={`${slide.heading}-${index}`}>
            <div className={styles.slide}>
              <h2 className={styles.heading}>{slide.heading}</h2>
              <p className={styles.body}>{slide.body}</p>
            </div>
          </div>
        ))}
      </Slider>
    </section>
  );
}
