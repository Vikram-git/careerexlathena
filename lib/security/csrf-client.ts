"use client";

import { CSRF_HEADER } from "./csrf-constants";

let cached: string | null = null;

export async function ensureCsrfToken(): Promise<string> {
  if (cached) return cached;
  const res = await fetch("/api/csrf", { credentials: "same-origin" });
  if (!res.ok) throw new Error("Could not obtain CSRF token");
  const json = (await res.json()) as { token?: string };
  if (!json.token) throw new Error("CSRF token missing");
  cached = json.token;
  return cached;
}

export async function csrfHeaders(): Promise<Record<string, string>> {
  const token = await ensureCsrfToken();
  return { [CSRF_HEADER]: token };
}
