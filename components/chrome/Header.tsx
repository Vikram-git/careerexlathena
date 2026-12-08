"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useState, type MouseEvent } from "react";
import styles from "./Header.module.css";

const PRIMARY_NAV = [
  { href: "https://www.exlathena.com/", label: "Product" },
  { href: "https://www.exlathena.com/integrations", label: "Integrations" },
  { href: "https://www.exlathena.com/#white-papers", label: "Resources" },
  { href: "/contact", label: "Contact", internal: true },
] as const;

export function Header() {
  const [open, setOpen] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    void fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { user?: unknown } | null) => {
        setLoggedIn(Boolean(data?.user));
      })
      .catch(() => setLoggedIn(false));
  }, []);

  const goCareersJobs = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setOpen(false);
    if (window.location.pathname === "/careers") {
      window.history.replaceState(null, "", "/careers#opportunities");
      document
        .getElementById("opportunities")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    window.location.assign("/careers#opportunities");
  };

  const close = () => setOpen(false);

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
                src="/brand/exlathena-logo-dark.png"
                alt="ExlAthena"
                width={250}
                height={37}
                className={styles.logo}
                priority
              />
            </Link>

            <nav className={styles.nav} aria-label="Primary">
              {PRIMARY_NAV.map((item) =>
                "internal" in item && item.internal ? (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={styles.navLink}
                  >
                    {item.label}
                  </Link>
                ) : (
                  <a key={item.href} href={item.href} className={styles.navLink}>
                    {item.label}
                  </a>
                ),
              )}
            </nav>

            <div className={styles.utils}>
              <Link
                href="/careers#opportunities"
                className={`${styles.utilLink} ${styles.utilLinkActive}`}
                onClick={goCareersJobs}
              >
                Careers
              </Link>
              <Link href={loggedIn ? "/dashboard" : "/login"} className={styles.utilLink}>
                {loggedIn ? "Dashboard" : "Log in"}
              </Link>
              <Link href="/contact" className={styles.cta}>
                Request demo
              </Link>
            </div>

            <button
              type="button"
              className={styles.menuBtn}
              aria-expanded={open}
              aria-controls={menuId}
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((v) => !v)}
            >
              <span className={open ? styles.menuIconOpen : styles.menuIcon} />
            </button>
          </div>
        </div>

        <div
          id={menuId}
          className={open ? `${styles.drawer} ${styles.drawerOpen}` : styles.drawer}
          hidden={!open}
        >
          <nav className={styles.drawerNav} aria-label="Mobile">
            <Link
              href="/careers#opportunities"
              className={styles.drawerLink}
              onClick={goCareersJobs}
            >
              Careers
            </Link>
            <Link
              href={loggedIn ? "/dashboard" : "/login"}
              className={styles.drawerLink}
              onClick={close}
            >
              {loggedIn ? "Dashboard" : "Log in"}
            </Link>
            {PRIMARY_NAV.map((item) =>
              "internal" in item && item.internal ? (
                <Link
                  key={item.href}
                  href={item.href}
                  className={styles.drawerLink}
                  onClick={close}
                >
                  {item.label}
                </Link>
              ) : (
                <a
                  key={item.href}
                  href={item.href}
                  className={styles.drawerLink}
                  onClick={close}
                >
                  {item.label}
                </a>
              ),
            )}
            <Link href="/contact" className={styles.drawerCta} onClick={close}>
              Request demo
            </Link>
          </nav>
        </div>
        {open ? (
          <button
            type="button"
            className={styles.backdrop}
            aria-label="Close menu"
            onClick={close}
          />
        ) : null}
      </header>
      <div className={styles.spacer} aria-hidden="true" />
    </>
  );
}
