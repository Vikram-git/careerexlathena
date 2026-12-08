import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Request a Supply Chain & Manufacturing AI Demo",
  description:
    "Book an ExlAthena demo or discovery workshop for supply chain and manufacturing decision intelligence.",
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function ContactLayout({ children }: { children: ReactNode }) {
  return children;
}
