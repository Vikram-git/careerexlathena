import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import blog from "@/content/blog.json";
import styles from "../blog.module.css";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return blog.posts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = blog.posts.find((p) => p.slug === slug);
  if (!post) return { title: "Post not found | ExlAthena" };
  return {
    title: `${post.title} | ExlAthena Blog`,
    description: post.excerpt,
  };
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params;
  const post = blog.posts.find((p) => p.slug === slug);
  if (!post) notFound();

  return (
    <article className={styles.article}>
      <div className={styles.container}>
        <Link href="/blog" className={styles.back}>
          ← All posts
        </Link>
        <div className={styles.articleMeta}>
          <span>{post.category}</span>
          <span>{formatDate(post.date)}</span>
        </div>
        <h1 className={styles.articleTitle}>{post.title}</h1>
        <div className={styles.prose}>
          {post.body.map((para) => (
            <p key={para.slice(0, 48)}>{para}</p>
          ))}
        </div>
        <div className={styles.articleCta}>
          <Link href="/contact" className={styles.btnPrimary}>
            Request a demo
          </Link>
          <Link href="/careers" className={styles.btnGhost}>
            See careers
          </Link>
        </div>
      </div>
    </article>
  );
}
