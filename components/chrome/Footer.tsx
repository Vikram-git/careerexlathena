import Image from "next/image";
import careers from "@/content/careers.json";
import styles from "./Footer.module.css";

const FOOTER_LINKS = [
  {
    href: careers.meta.privacyNoticeUrl,
    label: "Privacy Notice",
    external: true,
  },
  {
    href: careers.meta.cookiePolicyUrl,
    label: "Cookie Policy",
    external: true,
  },
  {
    href: careers.meta.accessibilityUrl,
    label: "Accessibility",
    external: true,
  },
  { href: "/careers/alerts", label: "Job alerts", external: false },
] as const;

export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.brandRow}>
          <Image
            src="/brand/exlathena-logo.png"
            alt="ExlAthena"
            width={250}
            height={37}
            className={styles.logo}
          />
        </div>
        <ul className={styles.links}>
          {FOOTER_LINKS.map((item) => (
            <li key={item.label}>
              <a
                href={item.href}
                className={styles.link}
                {...(item.external
                  ? { target: "_blank", rel: "noopener noreferrer" }
                  : {})}
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
        <p className={styles.legal}>
          © {year} ExlAthena. Kuala Lumpur · Chennai · Mumbai. Equal opportunity
          employer.
        </p>
      </div>
    </footer>
  );
}
