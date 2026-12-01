import { redirect } from "next/navigation";

type JobsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Job search lives on /careers#opportunities — keep this path as a redirect. */
export default async function JobsIndexRedirect({ searchParams }: JobsPageProps) {
  const params = await searchParams;
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string") sp.set(key, value);
    else if (Array.isArray(value)) {
      for (const v of value) sp.append(key, v);
    }
  }
  const qs = sp.toString();
  redirect(qs ? `/careers?${qs}#opportunities` : "/careers#opportunities");
}
