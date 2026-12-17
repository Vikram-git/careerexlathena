import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, Outfit } from "next/font/google";
import type { ReactNode } from "react";
import { SiteShell } from "@/components/chrome/SiteShell";
import "@/styles/globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
  variable: "--font-outfit",
});

const plex = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-plex",
});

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
    <html lang="en" className={`${outfit.variable} ${plex.variable}`}>
      <body className={`exlc-body ${plex.className}`}>
        <SiteShell>{children}</SiteShell>
      </body>
    </html>
  );
}
