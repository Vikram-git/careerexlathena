import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Job alerts",
  description: "Manage EXL job alert preferences.",
};

export default function AlertsLayout({ children }: { children: ReactNode }) {
  return children;
}
