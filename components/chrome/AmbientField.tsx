"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { HeroScene3D } from "@/components/careers/HeroScene3D";
import { PortalScene3D } from "./PortalScene3D";

/** Brand atmosphere + optional desktop 3D scene behind page content. */
export function AmbientField() {
  const pathname = usePathname();
  const onCareers =
    pathname === "/careers" ||
    pathname === "/careers/" ||
    pathname.startsWith("/careers/");
  const [showScene, setShowScene] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 900px)");
    const sync = () => setShowScene(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  return (
    <>
      <div className="exlc-ambient" aria-hidden="true">
        <span className="exlc-ambient-orb exlc-ambient-orb-a" />
        <span className="exlc-ambient-orb exlc-ambient-orb-b" />
        <span className="exlc-ambient-orb exlc-ambient-orb-c" />
        <span className="exlc-ambient-grid" />
      </div>
      {showScene ? (onCareers ? <HeroScene3D /> : <PortalScene3D />) : null}
    </>
  );
}
