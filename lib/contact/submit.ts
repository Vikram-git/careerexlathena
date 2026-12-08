import { newId } from "@/lib/auth/crypto-id";
import { getObjectStore } from "@/lib/storage";
import { enqueueOutbox } from "@/lib/outbox/queue";

export type DemoRequest = {
  id: string;
  type: "demo_request";
  submittedAt: string;
  source: "careers-site";
  data: {
    name: string;
    email: string;
    company: string;
    interest: string;
    message: string;
  };
};

export async function submitDemoRequest(data: DemoRequest["data"]) {
  const id = newId("demo");
  const submittedAt = new Date().toISOString();
  const yyyy = submittedAt.slice(0, 4);
  const mm = submittedAt.slice(5, 7);
  const record: DemoRequest = {
    id,
    type: "demo_request",
    submittedAt,
    source: "careers-site",
    data,
  };
  const store = getObjectStore();
  await store.putPrivate(
    `demo-requests/${yyyy}/${mm}/${id}.json`,
    JSON.stringify(record),
    "application/json",
  );
  await enqueueOutbox({
    id,
    type: "demo_request",
    submittedAt,
    source: "careers-site",
    data,
  });
  return record;
}
