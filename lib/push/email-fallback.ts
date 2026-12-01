/** SES email fallback paired with application-status pushes. */

export async function sendStatusEmail(input: {
  to: string;
  applicationId: string;
  status: string;
  trackUrl: string;
}): Promise<boolean> {
  const from = process.env.CAREERS_FROM_EMAIL;
  if (!from) return false;
  if (process.env.CAREERS_STORAGE_MODE === "local" && !process.env.FORCE_SES) {
    // Local: write a marker instead of calling SES
    const { getObjectStore, auditKey } = await import("@/lib/storage");
    const { ulid } = await import("ulid");
    await getObjectStore().putPrivate(
      auditKey(ulid()),
      JSON.stringify({
        type: "email.status_fallback",
        applicationId: input.applicationId,
        status: input.status,
        toDomain: input.to.split("@")[1] ?? "unknown",
        at: new Date().toISOString(),
      }),
      "application/json",
    );
    return true;
  }

  const { SESClient, SendEmailCommand } = await import("@aws-sdk/client-ses");
  const client = new SESClient({
    region: process.env.AWS_REGION ?? "us-east-1",
  });
  await client.send(
    new SendEmailCommand({
      Source: from,
      Destination: { ToAddresses: [input.to] },
      Message: {
        Subject: {
          Data: `ExlAthena application update (${input.applicationId})`,
        },
        Body: {
          Text: {
            Data: `Your application ${input.applicationId} is now "${input.status}".\n\nTrack status: ${input.trackUrl}\n`,
          },
        },
      },
    }),
  );
  return true;
}
