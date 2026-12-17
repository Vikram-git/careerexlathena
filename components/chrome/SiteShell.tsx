import type { ReactNode } from "react";
import { getChromeMode } from "@/lib/chrome-mode";
import { Header } from "./Header";
import { PortalMotion } from "./PortalMotion";
import { SiteAtmosphere, SiteFooter } from "./SiteChrome";

type SiteShellProps = {
  children: ReactNode;
};

/**
 * Renders header/footer only in standalone mode.
 * Embedded mode assumes the host site supplies chrome.
 */
export function SiteShell({ children }: SiteShellProps) {
  const mode = getChromeMode();
  const embedded = mode === "embedded";

  return (
    <div className="exlc-root" data-exlc-chrome={mode}>
      <SiteAtmosphere />
      <PortalMotion />
      <a href="#exlc-main" className="exlc-skip-link">
        Skip to main content
      </a>
      {!embedded ? <Header /> : null}
      <main id="exlc-main" className="exlc-main">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
