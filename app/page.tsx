import type { Metadata } from "next";
import { MarketingHome } from "@/components/home/MarketingHome";

export const metadata: Metadata = {
  title: "Supply Chain AI Software for Manufacturing | ExlAthena",
  description:
    "ExlAthena is the supply chain brain for manufacturing: knowledge-graph AI for demand planning, inventory optimization and live control towers on ERP data.",
};

export default function HomePage() {
  return <MarketingHome />;
}
