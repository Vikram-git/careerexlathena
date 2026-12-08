"use client";

import { useEffect, useState } from "react";

type SparklesProps = {
  /** Matches live main.js: hero=70, dark page-hero=48, light section-soft=30 */
  count?: number;
  light?: boolean;
  className?: string;
};

type Spec = {
  left: string;
  top: string;
  s: string;
  d: string;
  delay: string;
  star: boolean;
};

/**
 * Plum sparkles from https://www.exlathena.com/ (main.js + styles.css).
 */
export function Sparkles({ count = 48, light = false, className }: SparklesProps) {
  const [specs, setSpecs] = useState<Spec[]>([]);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const n = reduce ? Math.min(count, 16) : count;
    const next: Spec[] = [];
    for (let k = 0; k < n; k += 1) {
      const star = Math.random() < 0.4;
      const x =
        Math.random() < 0.65 ? 45 + Math.random() * 55 : Math.random() * 100;
      const y = x > 45 ? Math.random() * 70 : Math.random() * 100;
      next.push({
        left: `${x.toFixed(1)}%`,
        top: `${y.toFixed(1)}%`,
        s: star
          ? `${(14 + Math.random() * 22).toFixed(0)}px`
          : `${(2.5 + Math.random() * 3.5).toFixed(1)}px`,
        d: `${(2.2 + Math.random() * 3).toFixed(2)}s`,
        delay: `${(-Math.random() * 6).toFixed(2)}s`,
        star,
      });
    }
    setSpecs(next);
  }, [count]);

  if (specs.length === 0) return null;

  return (
    <div
      className={
        light
          ? `sparkles light${className ? ` ${className}` : ""}`
          : `sparkles${className ? ` ${className}` : ""}`
      }
      aria-hidden="true"
    >
      {specs.map((s, idx) => (
        <i
          key={idx}
          className={s.star ? "star" : undefined}
          style={
            {
              left: s.left,
              top: s.top,
              ["--s" as string]: s.s,
              ["--d" as string]: s.d,
              ["--delay" as string]: s.delay,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
