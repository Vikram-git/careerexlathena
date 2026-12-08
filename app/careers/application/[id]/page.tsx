import type { Metadata } from "next";
import { ApplicationStatusClient } from "@/components/apply/ApplicationStatusClient";

export const metadata: Metadata = {
  title: "Application · Candidate profile",
};

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string }>;
};

export default async function ApplicationStatusPage({
  params,
  searchParams,
}: PageProps) {
  const { id } = await params;
  const { token } = await searchParams;
  return <ApplicationStatusClient applicationId={id} token={token ?? ""} />;
}
