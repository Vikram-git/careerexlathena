import type { Metadata } from "next";
import { AosInit } from "@/components/careers/AosInit";
import { BeWhoYouAre } from "@/components/careers/BeWhoYouAre";
import { EqualOpportunity } from "@/components/careers/EqualOpportunity";
import { Hero } from "@/components/careers/Hero";
import { HomeCarryover } from "@/components/careers/HomeCarryover";
import { Notices } from "@/components/careers/Notices";
import { Opportunities } from "@/components/careers/Opportunities";
import { Overview } from "@/components/careers/Overview";
import { SectionNav } from "@/components/careers/SectionNav";
import { Testimonials } from "@/components/careers/Testimonials";
import { VideoBand } from "@/components/careers/VideoBand";
import { WhyExl } from "@/components/careers/WhyExl";
import { getCareersContent } from "@/lib/content";
import { loadJobIndex, loadTaxonomy } from "@/lib/jobs/load";
import { parseJobFilters } from "@/lib/jobs/search";

export const metadata: Metadata = {
  title: "Careers at ExlAthena",
  description:
    "Build the supply chain brain. Join ExlAthena in Kuala Lumpur, Chennai, and Mumbai.",
};

type CareersPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function CareersPage({ searchParams }: CareersPageProps) {
  const content = getCareersContent();
  const params = await searchParams;
  const [index, taxonomy] = await Promise.all([loadJobIndex(), loadTaxonomy()]);
  const initialFilters = parseJobFilters(params);

  return (
    <>
      <AosInit />
      <Hero content={content.hero} />
      <SectionNav items={content.sectionNav} />
      <Overview content={content.overview} />
      <HomeCarryover />
      <Opportunities
        content={content.opportunities}
        jobs={index.jobs}
        taxonomy={taxonomy}
        initialFilters={initialFilters}
      />
      <Notices content={content.notices} />
      <BeWhoYouAre content={content.beWhoYouAre} />
      <WhyExl content={content.whyExl} />
      <VideoBand content={content.videoBand} />
      <Testimonials content={content.testimonials} />
      <EqualOpportunity
        content={content.equalOpportunity}
        otherLinks={content.otherLinks}
      />
    </>
  );
}
