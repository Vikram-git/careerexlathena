import { findApplicationById } from "@/lib/applications/submit";
import { sendStatusEmail } from "@/lib/push/email-fallback";
import { sendPushToTopic } from "@/lib/push/sender";
import { applicationTopic } from "@/lib/push/topics";
import { getObjectStore, statusJsonKey } from "@/lib/storage";

export async function updateApplicationStatus(input: {
  applicationId: string;
  status: string;
  note?: string;
  siteOrigin?: string;
}): Promise<{ ok: true; etag?: string } | { ok: false; error: string }> {
  const found = await findApplicationById(input.applicationId);
  if (!found) return { ok: false, error: "Not found" };

  const store = getObjectStore();
  const prev = found.status as {
    status?: string;
    history?: Array<{ status: string; at: string; note?: string }>;
  };
  const next = {
    applicationId: input.applicationId,
    status: input.status,
    updatedAt: new Date().toISOString(),
    history: [
      ...(prev.history ?? []),
      {
        status: input.status,
        at: new Date().toISOString(),
        ...(input.note ? { note: input.note } : {}),
      },
    ],
  };

  try {
    const put = await store.putPrivate(
      statusJsonKey(found.prefix),
      JSON.stringify(next),
      "application/json",
      found.statusEtag ? { ifMatch: found.statusEtag } : undefined,
    );

    const candidate = found.application.candidate as
      | { email?: string }
      | undefined;
    const origin =
      input.siteOrigin ??
      process.env.NEXT_PUBLIC_SITE_ORIGIN ??
      "http://localhost:3000";
    const trackUrl = `${origin}/careers/application/${encodeURIComponent(input.applicationId)}`;

    // Always pair status push with email fallback
    await sendPushToTopic(applicationTopic(input.applicationId), {
      title: "Application update",
      body: `Your ExlAthena application is now “${input.status}”.`,
      tag: `application-${input.applicationId}`,
      data: { url: `/careers/application/${input.applicationId}` },
    });

    if (candidate?.email) {
      await sendStatusEmail({
        to: candidate.email,
        applicationId: input.applicationId,
        status: input.status,
        trackUrl,
      }).catch(() => undefined);
    }

    return { ok: true, etag: put.etag };
  } catch (e) {
    if (
      e instanceof Error &&
      (e.name === "PreconditionFailed" || e.message.includes("Precondition"))
    ) {
      return { ok: false, error: "Conflict — refresh and retry" };
    }
    throw e;
  }
}
