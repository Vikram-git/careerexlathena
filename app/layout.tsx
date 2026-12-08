import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SiteShell } from "@/components/chrome/SiteShell";
import "@/styles/globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0A2540",
};

export const metadata: Metadata = {
  title: {
    default: "Careers | ExlAthena",
    template: "%s | ExlAthena Careers",
  },
  description:
    "Build the supply chain brain. Careers at ExlAthena — manufacturing decision intelligence.",
  icons: {
    icon: [{ url: "/brand/favicon.ico", type: "image/x-icon" }],
    apple: [{ url: "/brand/apple-touch-icon.png", sizes: "180x180" }],
    shortcut: "/brand/favicon.ico",
  },
  applicationName: "ExlAthena Careers",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="exlc-body">
        <SiteShell>{children}</SiteShell>
      </body>
    </html>
  );
}
