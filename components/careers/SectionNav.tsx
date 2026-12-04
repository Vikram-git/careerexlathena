"use client";

import { useEffect, useRef, useState } from "react";
import type { CareersContent } from "@/lib/content";
import styles from "./SectionNav.module.css";

type SectionNavProps = {
  items: CareersContent["sectionNav"];
};

const SHORT_LABELS: Record<string, string> = {
  overview: "Overview",
  opportunities: "Roles",
  "why-exl": "Why us",
  testimonials: "Voices",
};

export function SectionNav({ items }: SectionNavProps) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? "");
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});

  useEffect(() => {
    const sections = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActiveId(visible[0].target.id);
        }
      },
      {
        rootMargin: "-30% 0px -55% 0px",
        threshold: [0.08, 0.2, 0.4],
      },
    );

    for (const section of sections) observer.observe(section);
    return () => observer.disconnect();
  }, [items]);

  useEffect(() => {
    const el = linkRefs.current[activeId];
    if (!el) return;
    el.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  }, [activeId]);

  return (
    <nav className={styles.nav} aria-label="Careers sections">
      <div className={styles.scroller}>
        <ul className={styles.list}>
          {items.map((item) => {
            const active = item.id === activeId;
            return (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  ref={(node) => {
                    linkRefs.current[item.id] = node;
                  }}
                  className={active ? `${styles.link} ${styles.linkActive}` : styles.link}
                  aria-current={active ? "true" : undefined}
                >
                  <span className={styles.labelFull}>{item.label}</span>
                  <span className={styles.labelShort}>
                    {SHORT_LABELS[item.id] ?? item.label}
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
