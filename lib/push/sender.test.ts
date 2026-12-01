import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import {
  getObjectStore,
  resetObjectStoreForTests,
  subscriptionKey,
} from "@/lib/storage";

vi.mock("web-push", () => ({
  default: {
    setVapidDetails: vi.fn(),
    sendNotification: vi.fn().mockResolvedValue({}),
  },
}));

describe("sendPushToTopic", () => {
  beforeEach(async () => {
    process.env.CAREERS_STORAGE_MODE = "local";
    process.env.VAPID_PUBLIC_KEY = "BPublicTestKey________________________";
    process.env.VAPID_PRIVATE_KEY = "PrivateTestKey_______________________";
    process.env.VAPID_SUBJECT = "mailto:test@example.com";
    resetObjectStoreForTests();
    await fs.rm(path.join(process.cwd(), ".data", "careers"), {
      recursive: true,
      force: true,
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("sends to stored subscriptions and counts results", async () => {
    const store = getObjectStore();
    await store.putPrivate(
      subscriptionKey("jobs/US/data-science", "abc123"),
      JSON.stringify({
        topic: "jobs/US/data-science",
        subscription: {
          endpoint: "https://push.example/abc",
          keys: { p256dh: "p", auth: "a" },
        },
      }),
      "application/json",
    );

    const { sendPushToTopic } = await import("./sender");
    const webpush = (await import("web-push")).default;

    const result = await sendPushToTopic("jobs/US/data-science", {
      title: "New ExlAthena role",
      body: "Data Scientist",
      data: { url: "/careers/jobs/x" },
    });

    expect(result.sent).toBe(1);
    expect(result.failed).toBe(0);
    expect(webpush.sendNotification).toHaveBeenCalledTimes(1);
  });

  it("removes 410 gone subscriptions", async () => {
    const store = getObjectStore();
    await store.putPrivate(
      subscriptionKey("jobs/US/analytics", "gone"),
      JSON.stringify({
        topic: "jobs/US/analytics",
        subscription: {
          endpoint: "https://push.example/gone",
          keys: { p256dh: "p", auth: "a" },
        },
      }),
      "application/json",
    );

    const webpush = (await import("web-push")).default;
    vi.mocked(webpush.sendNotification).mockRejectedValueOnce(
      Object.assign(new Error("Gone"), { statusCode: 410 }),
    );

    const { sendPushToTopic } = await import("./sender");
    const result = await sendPushToTopic("jobs/US/analytics", {
      title: "t",
      body: "b",
    });

    expect(result.removed).toBe(1);
    expect(result.sent).toBe(0);
    const remaining = await store.listPrivatePrefix(
      "subscriptions/jobs/US/analytics/",
    );
    expect(remaining).toHaveLength(0);
  });
});
