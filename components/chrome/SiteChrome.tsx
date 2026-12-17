"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { MarketingFooter } from "@/components/home/MarketingFooter";
import { AmbientField } from "./AmbientField";
import { Footer } from "./Footer";

export function SiteAtmosphere() {
  const pathname = usePathname();
  if (pathname === "/") return null;
  return <AmbientField />;
}

export function SiteFooter() {
  const pathname = usePathname();
  if (pathname === "/") return <MarketingFooter />;
  return <Footer />;
}

export function HomeBodyClass({ children }: { children: ReactNode }) {
  return children;
}
