import type { CareersContent } from "@/lib/content";
import styles from "./SectionNav.module.css";

type SectionNavProps = {
  items: CareersContent["sectionNav"];
};

export function SectionNav({ items }: SectionNavProps) {
  return (
    <nav className={styles.nav} aria-label="Careers sections">
      <ul className={styles.list}>
        {items.map((item, index) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              className={index === 0 ? `${styles.link} ${styles.linkActive}` : styles.link}
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
