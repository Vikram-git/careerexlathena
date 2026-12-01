import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import { resetObjectStoreForTests } from "@/lib/storage";
import { resetRateLimitForTests } from "@/lib/security/rate-limit";

describe("POST /api/applications", () => {
  beforeEach(async () => {
    process.env.CAREERS_STORAGE_MODE = "local";
    resetObjectStoreForTests();
    resetRateLimitForTests();
    await fs.rm(path.join(process.cwd(), ".data", "careers"), {
      recursive: true,
      force: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects honeypot submissions", async () => {
    const { POST } = await import("./route");
    const res = await POST(
      new Request("http://localhost/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ website: "https://spam.example", jobId: "x" }),
      }),
    );
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toBe("Rejected");
  });
});
