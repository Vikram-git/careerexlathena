import type { Metadata } from "next";
import Link from "next/link";
import { Sparkles } from "@/components/chrome/Sparkles";
import blog from "@/content/blog.json";
import styles from "./blog.module.css";

export const metadata: Metadata = {
  title: "Blog & insight | ExlAthena",
  description: blog.hero.lead,
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function BlogPage() {
  return (
    <div className={styles.root}>
      <section className={styles.hero}>
        <Sparkles count={48} />
        <div className={styles.container}>
          <p className={styles.eyebrow}>{blog.hero.eyebrow}</p>
          <h1 className={styles.title}>{blog.hero.title}</h1>
          <p className={styles.lead}>{blog.hero.lead}</p>
        </div>
      </section>

      <section className={styles.section} aria-label="Blog posts">
        <div className={styles.container}>
          <div className={styles.grid}>
            {blog.posts.map((post) => (
              <Link
                key={post.slug}
                href={`/blog/${post.slug}`}
                className={styles.card}
              >
                <div className={styles.meta}>
                  <span>{post.category}</span>
                  <span>{formatDate(post.date)}</span>
                </div>
                <h2 className={styles.cardTitle}>{post.title}</h2>
                <p className={styles.excerpt}>{post.excerpt}</p>
                <span className={styles.more}>Read →</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
