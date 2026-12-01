import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ApplyWizard } from "@/components/apply/ApplyWizard";
import { getCareersContent } from "@/lib/content";
import { getEnv } from "@/lib/env";
import { loadJobBySlug, loadTaxonomy } from "@/lib/jobs/load";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const job = await loadJobBySlug(slug);
  return { title: job ? `Apply — ${job.title}` : "Apply" };
}

export default async function ApplyPage({ params }: PageProps) {
  const { slug } = await params;
  const job = await loadJobBySlug(slug);
  if (!job || job.status === "closed") notFound();

  const [taxonomy, content] = await Promise.all([
    loadTaxonomy(),
    Promise.resolve(getCareersContent()),
  ]);
  const env = getEnv();

  return (
    <ApplyWizard
      job={job}
      skillSuggestions={taxonomy.skills}
      resumeParseEnabled={env.FEATURE_RESUME_PARSE}
      privacyNoticeUrl={content.meta.privacyNoticeUrl}
    />
  );
}
