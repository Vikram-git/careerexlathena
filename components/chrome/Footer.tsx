import Link from "next/link";
import careers from "@/content/careers.json";
import { BrandLogo } from "./BrandLogo";
import styles from "./Footer.module.css";

const HUBS = [
  { city: "Kuala Lumpur", country: "Malaysia", note: "APAC hub" },
  { city: "Chennai", country: "India", note: "Engineering" },
  { city: "Mumbai", country: "India", note: "Solutions" },
] as const;

const FOOTER_LINKS = [
  { href: "/", label: "Home" },
  { href: "/blog", label: "Blog" },
  { href: "/careers#opportunities", label: "Open roles" },
  { href: "/careers/alerts", label: "Job alerts" },
  { href: "/contact", label: "Request demo" },
  { href: "/login", label: "Log in" },
  { href: "https://www.exlathena.com/", label: "Product", external: true },
  {
    href: careers.meta.privacyNoticeUrl,
    label: "Privacy",
    external: true,
  },
  {
    href: careers.meta.cookiePolicyUrl,
    label: "Cookies",
    external: true,
  },
  {
    href: careers.meta.accessibilityUrl,
    label: "Accessibility",
    external: true,
  },
] as const;

export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className={styles.footer} id="company">
      <div className={styles.inner}>
        <div className={styles.top}>
          <div className={styles.brandBlock}>
            <Link href="/" className={styles.brandLink} aria-label="ExlAthena home">
              <BrandLogo className={styles.logo} onDark priority={false} />
            </Link>
            <p className={styles.tagline}>
              AI decision engine for manufacturing &amp; supply chain — demand,
              production, inventory, and live tracking on one knowledge graph.
            </p>
            <p className={styles.contact}>
              <a href="mailto:info@exlathena.com">info@exlathena.com</a>
              <span aria-hidden="true"> · </span>
              <a href="https://www.exlathena.com/" rel="noopener noreferrer">
                exlathena.com
              </a>
            </p>
          </div>

          <div className={styles.hubs}>
            <p className={styles.hubsLabel}>Our hubs</p>
            <ul className={styles.hubList}>
              {HUBS.map((hub) => (
                <li key={hub.city} className={styles.hub}>
                  <strong>{hub.city}</strong>
                  <span>
                    {hub.country} — {hub.note}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <ul className={styles.links}>
          {FOOTER_LINKS.map((item) => (
            <li key={item.label}>
              {"external" in item && item.external ? (
                <a
                  href={item.href}
                  className={styles.link}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {item.label}
                </a>
              ) : (
                <Link href={item.href} className={styles.link}>
                  {item.label}
                </Link>
              )}
            </li>
          ))}
        </ul>

        <p className={styles.legal}>
          © {year} ExlAthena. Equal opportunity employer. Hiring across Kuala
          Lumpur, Chennai, and Mumbai.
        </p>
      </div>
    </footer>
  );
}
