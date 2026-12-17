"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { BrandLogo } from "./BrandLogo";
import styles from "./Header.module.css";

const MARKETING = "https://www.exlathena.com";

const PRIMARY_NAV = [
  { href: "/", label: "Home", internal: true },
  { href: `${MARKETING}/platform`, label: "Platform" },
  { href: `${MARKETING}/integrations`, label: "Integrations" },
] as const;

const SOLUTION_NAV = [
  { href: `${MARKETING}/solutions/demand-planning`, label: "Demand planning" },
  {
    href: `${MARKETING}/solutions/inventory-optimization`,
    label: "Inventory optimization",
  },
  {
    href: `${MARKETING}/solutions/decision-intelligence`,
    label: "Decision intelligence",
  },
  { href: `${MARKETING}/solutions/master-data`, label: "Master data" },
  {
    href: `${MARKETING}/solutions/predictive-maintenance`,
    label: "Predictive maintenance",
  },
  { href: `${MARKETING}/solutions/physical-ai`, label: "Physical AI" },
] as const;

const AFTER_SOLUTIONS = [
  { href: `${MARKETING}/industries`, label: "Industries" },
  { href: `${MARKETING}/resources`, label: "Resources" },
  { href: `${MARKETING}/about`, label: "About" },
] as const;

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [solutionsOpen, setSolutionsOpen] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const menuId = useId();
  const dropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open && !solutionsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setSolutionsOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    if (open) document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, solutionsOpen]);

  useEffect(() => {
    const onPointer = (e: PointerEvent) => {
      if (!dropRef.current?.contains(e.target as Node)) {
        setSolutionsOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, []);

  useEffect(() => {
    setOpen(false);
    setSolutionsOpen(false);
  }, [pathname]);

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

  const close = () => {
    setOpen(false);
    setSolutionsOpen(false);
  };

  const homeActive = pathname === "/";
  const careersActive = pathname.startsWith("/careers");
  const blogActive = pathname.startsWith("/blog");
  const contactActive = pathname === "/contact";
  const loginHref = loggedIn ? "/dashboard" : "/login";
  const loginLabel = loggedIn ? "Dashboard" : "Log in";

  return (
    <>
      <header className={styles.header}>
        <div className={styles.navbar}>
          <div className={styles.inner}>
            <Link href="/" className={styles.brand} aria-label="ExlAthena home">
              <BrandLogo className={styles.logo} onDark priority />
              <BrandLogo
                className={`${styles.logoAlt} ${styles.logoLight}`}
                onDark={false}
                priority
              />
            </Link>

            <nav className={styles.nav} aria-label="Primary">
              {PRIMARY_NAV.map((item) =>
                "internal" in item && item.internal ? (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={
                      homeActive
                        ? `${styles.navLink} ${styles.navLinkActive}`
                        : styles.navLink
                    }
                    aria-current={homeActive ? "page" : undefined}
                  >
                    {item.label}
                  </Link>
                ) : (
                  <a key={item.href} href={item.href} className={styles.navLink}>
                    {item.label}
                  </a>
                ),
              )}

              <div
                className={
                  solutionsOpen
                    ? `${styles.drop} ${styles.dropOpen}`
                    : styles.drop
                }
                ref={dropRef}
              >
                <button
                  type="button"
                  className={styles.dropBtn}
                  aria-expanded={solutionsOpen}
                  aria-haspopup="true"
                  onClick={() => setSolutionsOpen((v) => !v)}
                >
                  Solutions
                </button>
                <div className={styles.dropMenu}>
                  {SOLUTION_NAV.map((item) => (
                    <a
                      key={item.href}
                      href={item.href}
                      className={styles.dropLink}
                    >
                      {item.label}
                    </a>
                  ))}
                </div>
              </div>

              {AFTER_SOLUTIONS.map((item) => (
                <a key={item.href} href={item.href} className={styles.navLink}>
                  {item.label}
                </a>
              ))}

              <Link
                href="/blog"
                className={
                  blogActive
                    ? `${styles.navLink} ${styles.navLinkActive}`
                    : styles.navLink
                }
                aria-current={blogActive ? "page" : undefined}
              >
                Blog
              </Link>
              <Link
                href="/careers#opportunities"
                className={
                  careersActive
                    ? `${styles.navLink} ${styles.navLinkActive}`
                    : styles.navLink
                }
                onClick={goCareersJobs}
                aria-current={careersActive ? "page" : undefined}
              >
                Careers
              </Link>

              <Link href={loginHref} className={styles.login}>
                {loginLabel}
              </Link>
              <Link
                href="/contact"
                className={
                  contactActive ? `${styles.cta} ${styles.ctaActive}` : styles.cta
                }
              >
                Request demo
              </Link>
            </nav>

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
              href="/"
              className={
                homeActive
                  ? `${styles.drawerLink} ${styles.drawerLinkActive}`
                  : styles.drawerLink
              }
              onClick={close}
            >
              Home
            </Link>
            <a
              href={`${MARKETING}/platform`}
              className={styles.drawerLink}
              onClick={close}
            >
              Platform
            </a>
            <a
              href={`${MARKETING}/integrations`}
              className={styles.drawerLink}
              onClick={close}
            >
              Integrations
            </a>
            <button
              type="button"
              className={styles.drawerDropBtn}
              aria-expanded={solutionsOpen}
              onClick={() => setSolutionsOpen((v) => !v)}
            >
              Solutions
            </button>
            {solutionsOpen ? (
              <div className={styles.drawerDrop}>
                {SOLUTION_NAV.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    className={styles.drawerSubLink}
                    onClick={close}
                  >
                    {item.label}
                  </a>
                ))}
              </div>
            ) : null}
            {AFTER_SOLUTIONS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={styles.drawerLink}
                onClick={close}
              >
                {item.label}
              </a>
            ))}
            <Link
              href="/blog"
              className={
                blogActive
                  ? `${styles.drawerLink} ${styles.drawerLinkActive}`
                  : styles.drawerLink
              }
              onClick={close}
            >
              Blog
            </Link>
            <Link
              href="/careers#opportunities"
              className={
                careersActive
                  ? `${styles.drawerLink} ${styles.drawerLinkActive}`
                  : styles.drawerLink
              }
              onClick={goCareersJobs}
            >
              Careers
            </Link>
            <Link href={loginHref} className={styles.drawerLogin} onClick={close}>
              {loginLabel}
            </Link>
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
      {pathname === "/" ? null : (
        <div className={styles.spacer} aria-hidden="true" />
      )}
    </>
  );
}
