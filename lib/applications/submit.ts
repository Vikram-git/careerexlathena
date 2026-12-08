import { ulid } from "ulid";
import {
  applicationSubmitSchema,
  MAX_UPLOAD_BYTES,
  type ApplicationSubmit,
  type LocalFileMeta,
} from "@/lib/schemas/application";
import { kindFilename } from "@/lib/security/filenames";
import { sniffDocument } from "@/lib/security/magic";
import { mintTrackingToken } from "@/lib/security/tokens";
import {
  applicationFileKey,
  applicationIdIndexKey,
  applicationJsonKey,
  applicationPrefix,
  auditKey,
  dedupeKey,
  getObjectStore,
  statusJsonKey,
  tmpUploadKey,
} from "@/lib/storage";
import { emailDedupeHash, newApplicationId } from "./ids";

export class ApplicationConflictError extends Error {
  constructor(message = "You have already applied to this job") {
    super(message);
    this.name = "ApplicationConflictError";
  }
}

export class ApplicationValidationError extends Error {
  constructor(
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApplicationValidationError";
  }
}

type InlineUpload = {
  fileName?: string;
  mimeType?: string;
  kind?: string;
  base64?: string;
  size?: number;
};

async function materializeInlineUpload(
  meta: LocalFileMeta,
  inline: InlineUpload | undefined,
): Promise<Buffer | null> {
  if (!inline?.base64) return null;
  const mode = process.env.CAREERS_STORAGE_MODE ?? "local";
  // Inline bytes are a fallback for ephemeral/local hosts and blob cold starts.
  if (mode === "s3") return null;
  if (typeof inline.size === "number" && inline.size > MAX_UPLOAD_BYTES) {
    throw new ApplicationValidationError(`Upload too large: ${meta.fileName}`);
  }
  const body = Buffer.from(inline.base64, "base64");
  if (body.length > MAX_UPLOAD_BYTES) {
    throw new ApplicationValidationError(`Upload too large: ${meta.fileName}`);
  }
  if (meta.kind === "resume" || meta.kind === "coverLetter") {
    const sniff = sniffDocument(body.subarray(0, 8));
    if (!sniff.ok) {
      throw new ApplicationValidationError(
        `File type not allowed: ${meta.fileName}`,
      );
    }
  }
  const store = getObjectStore();
  const key = tmpUploadKey(meta.uploadId, meta.fileName);
  await store.putPrivate(key, body, inline.mimeType ?? meta.mimeType);
  return body;
}

async function assertTmpUpload(
  meta: LocalFileMeta,
  inlineUploads?: Record<string, InlineUpload>,
) {
  const store = getObjectStore();
  const key = tmpUploadKey(meta.uploadId, meta.fileName);
  let head = await store.headPrivate(key);
  if (!head) {
    const body = await materializeInlineUpload(
      meta,
      inlineUploads?.[meta.uploadId],
    );
    if (!body) {
      throw new ApplicationValidationError(
        `Upload missing: ${meta.fileName}. Please re-upload your resume and try again.`,
      );
    }
    head = { key, contentLength: body.length };
  }
  if ((head?.contentLength ?? 0) > MAX_UPLOAD_BYTES) {
    throw new ApplicationValidationError(`Upload too large: ${meta.fileName}`);
  }
  const obj = await store.getPrivate(key);
  if (!obj) {
    throw new ApplicationValidationError(`Upload unreadable: ${meta.fileName}`);
  }
  if (meta.kind === "resume" || meta.kind === "coverLetter") {
    const sniff = sniffDocument(obj.body.subarray(0, 8));
    if (!sniff.ok) {
      throw new ApplicationValidationError(
        `File type not allowed: ${meta.fileName}`,
      );
    }
  }
  return { key, body: obj.body, contentType: obj.contentType ?? meta.mimeType };
}

function collectUploads(payload: ApplicationSubmit): LocalFileMeta[] {
  const files: LocalFileMeta[] = [payload.basics.resume];
  if (payload.documents.coverLetterFile) {
    files.push(payload.documents.coverLetterFile);
  }
  files.push(...(payload.documents.otherFiles ?? []));
  return files;
}

export async function submitApplication(
  raw: unknown,
  opts?: { userId?: string | null },
): Promise<{
  applicationId: string;
  trackingToken: string;
}> {
  const rawObj =
    raw && typeof raw === "object"
      ? (raw as Record<string, unknown>)
      : ({} as Record<string, unknown>);
  const inlineUploads =
    rawObj.inlineUploads && typeof rawObj.inlineUploads === "object"
      ? (rawObj.inlineUploads as Record<string, InlineUpload>)
      : undefined;
  const { inlineUploads: _iu, ...rest } = rawObj;
  void _iu;

  const parsed = applicationSubmitSchema.safeParse(rest);
  if (!parsed.success) {
    throw new ApplicationValidationError("Invalid application payload", parsed.error.flatten());
  }
  const payload = parsed.data;
  const uploads = collectUploads(payload);
  const store = getObjectStore();
  const applicationId = newApplicationId();
  const now = new Date();
  const prefix = applicationPrefix(payload.jobId, applicationId, now);
  const { token, tokenHash } = mintTrackingToken();
  const emailHash = emailDedupeHash(payload.basics.email);

  // Dedupe first (If-None-Match: *) — conflict = already applied
  try {
    await store.putPrivate(
      dedupeKey(payload.jobId, emailHash),
      JSON.stringify({
        applicationId,
        jobId: payload.jobId,
        createdAt: now.toISOString(),
      }),
      "application/json",
      { ifNoneMatch: "*" },
    );
  } catch (e) {
    if (
      e instanceof Error &&
      (e.name === "PreconditionFailed" ||
        e.message.includes("Precondition") ||
        (e as { Code?: string }).Code === "PreconditionFailed")
    ) {
      throw new ApplicationConflictError();
    }
    // Local FS stores may throw differently for If-None-Match conflicts
    if (
      e instanceof Error &&
      /already exists|EEXIST|Precondition/i.test(e.message)
    ) {
      throw new ApplicationConflictError();
    }
    throw e;
  }

  // Verify + move uploads tmp → final (no shared RMW)
  const movedFiles: Array<{ kind: string; key: string; fileName: string }> = [];
  for (const meta of uploads) {
    const tmp = await assertTmpUpload(meta, inlineUploads);
    const finalName = kindFilename(meta.kind, meta.fileName);
    const finalKey = applicationFileKey(prefix, finalName);
    await store.putPrivate(finalKey, tmp.body, tmp.contentType);
    await store.deletePrivate(tmp.key).catch(() => undefined);
    movedFiles.push({ kind: meta.kind, key: finalKey, fileName: finalName });
  }

  const applicationRecord = {
    applicationId,
    jobId: payload.jobId,
    jobSlug: payload.jobSlug,
    jobTitle:
      typeof rawObj.jobTitle === "string" ? rawObj.jobTitle : undefined,
    createdAt: now.toISOString(),
    tokenHash,
    aiScreeningOptOut: payload.preferences.aiScreeningOptOut,
    privacyConsent: payload.preferences.privacyConsent,
    candidate: {
      firstName: payload.basics.firstName,
      lastName: payload.basics.lastName,
      email: payload.basics.email,
      mobileE164: payload.basics.mobileE164,
      currentLocation: payload.basics.currentLocation,
    },
    experience: payload.experience,
    education: payload.education,
    skills: payload.skills,
    questions: payload.questions,
    documents: {
      coverLetterText: payload.documents.coverLetterText,
      files: movedFiles,
    },
    preferences: {
      howDidYouHear: payload.preferences.howDidYouHear,
      referralId: payload.preferences.referralId,
      jobAlertEmail: payload.preferences.jobAlertEmail,
      jobAlertPush: payload.preferences.jobAlertPush,
      accommodationRequest: payload.preferences.accommodationRequest,
      impersonationAck: payload.preferences.impersonationAck,
    },
  };

  // Never log PII — audit without email/name
  await store.putPrivate(
    applicationJsonKey(prefix),
    JSON.stringify(applicationRecord),
    "application/json",
  );

  await store.putPrivate(
    statusJsonKey(prefix),
    JSON.stringify({
      applicationId,
      status: "submitted",
      updatedAt: now.toISOString(),
      history: [{ status: "submitted", at: now.toISOString() }],
    }),
    "application/json",
  );

  await store.putPrivate(
    applicationIdIndexKey(applicationId),
    JSON.stringify({ prefix, jobId: payload.jobId, createdAt: now.toISOString() }),
    "application/json",
  );

  await store.putPrivate(
    auditKey(ulid(), now),
    JSON.stringify({
      type: "application.submitted",
      applicationId,
      jobId: payload.jobId,
      aiScreeningOptOut: payload.preferences.aiScreeningOptOut,
      at: now.toISOString(),
    }),
    "application/json",
  );

  if (opts?.userId) {
    await store.putPrivate(
      `indexes/user/${opts.userId}/${applicationId}.json`,
      JSON.stringify({
        applicationId,
        jobId: payload.jobId,
        jobSlug: payload.jobSlug,
        createdAt: now.toISOString(),
        prefix,
      }),
      "application/json",
    );
  }
  await store.putPrivate(
    `indexes/job/${payload.jobId}/${applicationId}.json`,
    JSON.stringify({
      applicationId,
      userId: opts?.userId ?? null,
      createdAt: now.toISOString(),
      prefix,
    }),
    "application/json",
  );

  // Outbox → company webhook (best-effort; never blocks success)
  try {
    const { enqueueOutbox } = await import("@/lib/outbox/queue");
    let resumeUrl: string | undefined;
    const resumeFile = movedFiles.find((f) => f.kind === "resume");
    if (resumeFile) {
      resumeUrl = await store
        .getPresignedGetUrl(resumeFile.key, 60 * 60 * 24 * 7)
        .catch(() => undefined);
    }
    await enqueueOutbox({
      id: applicationId,
      type: "job_application",
      submittedAt: now.toISOString(),
      source: "careers-site",
      data: {
        applicationId,
        jobId: payload.jobId,
        jobSlug: payload.jobSlug,
        jobTitle: applicationRecord.jobTitle,
        candidate: applicationRecord.candidate,
        skills: payload.skills,
        resumeUrl,
        userId: opts?.userId ?? null,
      },
    });
  } catch {
    /* never fail submit on outbox */
  }

  // SES confirmation — best-effort; local mode skips
  await sendConfirmationEmail(payload.basics.email, applicationId).catch(
    () => undefined,
  );

  return { applicationId, trackingToken: token };
}

async function sendConfirmationEmail(email: string, applicationId: string) {
  const from = process.env.CAREERS_FROM_EMAIL;
  if (!from || process.env.CAREERS_STORAGE_MODE !== "s3") return;
  const { SESClient, SendEmailCommand } = await import("@aws-sdk/client-ses");
  const client = new SESClient({
    region: process.env.AWS_REGION ?? "us-east-1",
  });
  await client.send(
    new SendEmailCommand({
      Source: from,
      Destination: { ToAddresses: [email] },
      Message: {
        Subject: { Data: `ExlAthena application received (${applicationId})` },
        Body: {
          Text: {
            Data: `We received your application (${applicationId}). You can track status with your secure link.`,
          },
        },
      },
    }),
  );
}

export async function findApplicationById(applicationId: string): Promise<{
  prefix: string;
  application: Record<string, unknown>;
  status: Record<string, unknown>;
  statusEtag?: string;
} | null> {
  const store = getObjectStore();

  let prefix: string | null = null;
  const indexObj = await store.getPrivate(applicationIdIndexKey(applicationId));
  if (indexObj) {
    try {
      const idx = JSON.parse(indexObj.body.toString("utf8")) as {
        prefix?: string;
      };
      if (idx.prefix) prefix = idx.prefix;
    } catch {
      /* fall through to scan */
    }
  }

  if (!prefix) {
    const keys = await store.listPrivatePrefix("applications/");
    const match = keys.find(
      (k) =>
        k.includes(`/${applicationId}/application.json`) ||
        k.endsWith(`${applicationId}/application.json`),
    );
    if (!match) return null;
    prefix = match.replace(/application\.json$/, "");
  }

  const appObj = await store.getPrivate(applicationJsonKey(prefix));
  const statusObj = await store.getPrivate(statusJsonKey(prefix));
  if (!appObj || !statusObj) return null;
  return {
    prefix,
    application: JSON.parse(appObj.body.toString("utf8")) as Record<
      string,
      unknown
    >,
    status: JSON.parse(statusObj.body.toString("utf8")) as Record<
      string,
      unknown
    >,
    statusEtag: statusObj.etag,
  };
}
