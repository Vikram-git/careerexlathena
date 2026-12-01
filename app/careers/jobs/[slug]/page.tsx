import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JobDetailView } from "@/components/jobs/JobDetailView";
import { loadJobBySlug, loadJobIndex } from "@/lib/jobs/load";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateStaticParams() {
  const index = await loadJobIndex();
  return index.jobs.map((j) => ({ slug: j.slug }));
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const job = await loadJobBySlug(slug);
  if (!job) return { title: "Job not found" };
  return {
    title: job.title,
    description: `${job.title} — ${job.location}, ${job.country}`,
  };
}

export default async function JobDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const job = await loadJobBySlug(slug);
  if (!job || job.status === "closed") notFound();
  return <JobDetailView job={job} />;
}
