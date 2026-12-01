"use client";

import { useEffect } from "react";

type LeavePageGuardProps = {
  enabled: boolean;
};

export function LeavePageGuard({ enabled }: LeavePageGuardProps) {
  useEffect(() => {
    if (!enabled) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [enabled]);

  return null;
}
