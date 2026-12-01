/**
 * S3-triggered push sender — ObjectCreated on public jobs/*.json.
 * Self-contained for Lambda packaging (no Next path aliases).
 */
import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import {
  GetSecretValueCommand,
  SecretsManagerClient,
} from "@aws-sdk/client-secrets-manager";
import webpush from "web-push";

type S3Event = {
  Records: Array<{
    s3: { object: { key: string } };
  }>;
};

type VapidSecret = {
  publicKey: string;
  privateKey: string;
  subject?: string;
};

type JobDoc = {
  slug: string;
  title: string;
  countryCode: string;
  department: string;
  status?: string;
};

type StoredSub = {
  topic: string;
  subscription: {
    endpoint: string;
    keys: { p256dh: string; auth: string };
  };
};

const s3 = new S3Client({});
const secrets = new SecretsManagerClient({});

let vapidCache: VapidSecret | null = null;

async function loadVapid(): Promise<VapidSecret> {
  if (vapidCache) return vapidCache;
  const arn = process.env.VAPID_SECRET_ARN;
  if (!arn) throw new Error("VAPID_SECRET_ARN missing");
  const out = await secrets.send(
    new GetSecretValueCommand({ SecretId: arn }),
  );
  const parsed = JSON.parse(out.SecretString ?? "{}") as VapidSecret;
  if (!parsed.publicKey || !parsed.privateKey) {
    throw new Error("VAPID secret incomplete");
  }
  vapidCache = parsed;
  return parsed;
}

function jobTopic(countryCode: string, department: string): string {
  const country = countryCode.trim().toUpperCase() || "XX";
  const dept =
    department
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "general";
  return `jobs/${country}/${dept}`;
}

async function streamToString(
  body: { transformToString?: () => Promise<string> } | undefined,
): Promise<string> {
  if (!body?.transformToString) return "";
  return body.transformToString();
}

async function listSubscriptions(
  privateBucket: string,
  topic: string,
): Promise<Array<{ key: string; sub: StoredSub }>> {
  const prefix = `subscriptions/${topic}/`;
  const keys: string[] = [];
  let token: string | undefined;
  do {
    const page = await s3.send(
      new ListObjectsV2Command({
        Bucket: privateBucket,
        Prefix: prefix,
        ContinuationToken: token,
      }),
    );
    for (const obj of page.Contents ?? []) {
      if (obj.Key) keys.push(obj.Key);
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);

  const out: Array<{ key: string; sub: StoredSub }> = [];
  for (const key of keys) {
    const got = await s3.send(
      new GetObjectCommand({ Bucket: privateBucket, Key: key }),
    );
    const text = await streamToString(got.Body as { transformToString?: () => Promise<string> });
    try {
      out.push({ key, sub: JSON.parse(text) as StoredSub });
    } catch {
      /* skip */
    }
  }
  return out;
}

async function sendToTopic(
  privateBucket: string,
  topic: string,
  payload: { title: string; body: string; tag: string; url: string },
): Promise<void> {
  const vapid = await loadVapid();
  webpush.setVapidDetails(
    vapid.subject ?? "mailto:careers-noreply@example.com",
    vapid.publicKey,
    vapid.privateKey,
  );

  const subs = await listSubscriptions(privateBucket, topic);
  for (const { key, sub } of subs) {
    let attempt = 0;
    while (attempt < 3) {
      attempt += 1;
      try {
        await webpush.sendNotification(
          sub.subscription,
          JSON.stringify({
            title: payload.title,
            body: payload.body,
            tag: payload.tag,
            data: { url: payload.url },
          }),
        );
        break;
      } catch (e) {
        const statusCode =
          e && typeof e === "object" && "statusCode" in e
            ? Number((e as { statusCode: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          await s3.send(
            new DeleteObjectCommand({ Bucket: privateBucket, Key: key }),
          );
          break;
        }
        if (attempt >= 3) {
          const day = new Date().toISOString().slice(0, 10);
          await s3.send(
            new PutObjectCommand({
              Bucket: privateBucket,
              Key: `audit/${day}/push-dlq-${Date.now()}.json`,
              Body: JSON.stringify({
                type: "push.dlq",
                topic,
                statusCode,
                at: new Date().toISOString(),
              }),
              ContentType: "application/json",
            }),
          );
          break;
        }
        await new Promise((r) => setTimeout(r, 200 * 2 ** (attempt - 1)));
      }
    }
  }
}

export async function handler(event: S3Event): Promise<void> {
  const privateBucket = process.env.PRIVATE_BUCKET;
  const publicBucket = process.env.PUBLIC_BUCKET;
  if (!privateBucket || !publicBucket) {
    throw new Error("PRIVATE_BUCKET / PUBLIC_BUCKET required");
  }

  for (const record of event.Records) {
    const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, " "));
    if (!key.startsWith("jobs/") || !key.endsWith(".json") || key.endsWith("index.json")) {
      continue;
    }
    const got = await s3.send(
      new GetObjectCommand({ Bucket: publicBucket, Key: key }),
    );
    const text = await streamToString(
      got.Body as { transformToString?: () => Promise<string> },
    );
    const job = JSON.parse(text) as JobDoc;
    if (job.status && job.status !== "open") continue;

    const topic = jobTopic(job.countryCode, job.department);
    await sendToTopic(privateBucket, topic, {
      title: "New ExlAthena role",
      body: `${job.title} — ${job.department}`,
      tag: `job-${job.slug}`,
      url: `/careers/jobs/${job.slug}`,
    });
  }
}
