"use client";

import { usePathname } from "next/navigation";
import { HeroScene3D } from "@/components/careers/HeroScene3D";
import { PortalScene3D } from "./PortalScene3D";

/** Brand atmosphere + full-viewport 3D scene behind page content. */
export function AmbientField() {
  const pathname = usePathname();
  const onCareers =
    pathname === "/careers" ||
    pathname === "/careers/" ||
    pathname.startsWith("/careers/");

  return (
    <>
      <div className="exlc-ambient" aria-hidden="true">
        <span className="exlc-ambient-orb exlc-ambient-orb-a" />
        <span className="exlc-ambient-orb exlc-ambient-orb-b" />
        <span className="exlc-ambient-orb exlc-ambient-orb-c" />
        <span className="exlc-ambient-grid" />
      </div>
      {onCareers ? <HeroScene3D /> : <PortalScene3D />}
    </>
  );
}
