import { redirect } from "next/navigation";

/** Root redirects into the careers module. */
export default function HomePage() {
  redirect("/careers");
}
