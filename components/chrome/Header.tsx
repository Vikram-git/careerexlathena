"use client";

import Image from "next/image";
import Link from "next/link";
import type { MouseEvent } from "react";
import styles from "./Header.module.css";

const PRIMARY_NAV = [
  { href: "https://www.exlathena.com/", label: "Product" },
  { href: "https://www.exlathena.com/integrations", label: "Integrations" },
  { href: "https://www.exlathena.com/#white-papers", label: "Resources" },
  { href: "mailto:info@exlathena.com", label: "Contact" },
] as const;

export function Header() {
  const goCareersJobs = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    // Careers nav should show available jobs
    if (window.location.pathname === "/careers") {
      window.history.replaceState(null, "", "/careers#opportunities");
      document
        .getElementById("opportunities")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    window.location.assign("/careers#opportunities");
  };

  return (
    <>
      <header className={styles.header}>
        <div className={styles.navbar}>
          <div className={styles.inner}>
            <Link
              href="https://www.exlathena.com/"
              className={styles.brand}
              aria-label="ExlAthena home"
            >
              <Image
                src="/brand/exlathena-logo.png"
                alt="ExlAthena"
                width={250}
                height={37}
                className={styles.logo}
                priority
              />
            </Link>

            <nav className={styles.nav} aria-label="Primary">
              {PRIMARY_NAV.map((item) => (
                <a key={item.href} href={item.href} className={styles.navLink}>
                  {item.label}
                </a>
              ))}
            </nav>

            <div className={styles.utils}>
              <Link
                href="/careers#opportunities"
                className={`${styles.utilLink} ${styles.utilLinkActive}`}
                onClick={goCareersJobs}
              >
                Careers
              </Link>
              <a href="https://www.exlathena.com/" className={styles.utilLink}>
                Live ops
              </a>
              <a href="mailto:info@exlathena.com" className={styles.cta}>
                Get in touch
              </a>
            </div>
          </div>
        </div>
      </header>
      <div className={styles.spacer} aria-hidden="true" />
    </>
  );
}
