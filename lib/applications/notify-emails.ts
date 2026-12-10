import { getObjectStore, auditKey } from "@/lib/storage";
import { ulid } from "ulid";

export type ApplicationEmailInput = {
  applicationId: string;
  jobTitle?: string;
  jobSlug?: string;
  candidate: {
    firstName: string;
    lastName: string;
    email: string;
    mobileE164?: string;
    currentLocation?: string;
  };
  skills?: string[];
  trackingToken?: string;
};

function siteOrigin() {
  return (
    process.env.NEXT_PUBLIC_SITE_ORIGIN ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

function fromAddress() {
  const raw = process.env.CAREERS_FROM_EMAIL ?? "careers@exlathena.com";
  // Nodemailer/Resend accept display names; storage config may store a bare address
  if (raw.includes("<") || raw.includes("@")) {
    if (raw.includes("<")) return raw;
    return `ExlAthena Careers <${raw}>`;
  }
  return raw;
}

function companyNotifyTo() {
  return process.env.NOTIFY_EMAIL ?? process.env.CAREERS_HR_EMAIL;
}

async function auditEmail(type: string, meta: Record<string, unknown>) {
  try {
    await getObjectStore().putPrivate(
      auditKey(ulid()),
      JSON.stringify({
        type,
        ...meta,
        at: new Date().toISOString(),
      }),
      "application/json",
    );
  } catch {
    /* ignore */
  }
}

async function sendViaResend(input: {
  to: string | string[];
  subject: string;
  text: string;
  html: string;
}): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: fromAddress(),
      to: Array.isArray(input.to) ? input.to : [input.to],
      subject: input.subject,
      text: input.text,
      html: input.html,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error("[email] resend failed", res.status, body.slice(0, 400));
  }
  return res.ok;
}

/** Gmail SMTP — best for local tests to real inboxes (needs App Password). */
async function sendViaSmtp(input: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<boolean> {
  const user = process.env.GMAIL_USER ?? process.env.SMTP_USER;
  const pass = process.env.GMAIL_APP_PASSWORD ?? process.env.SMTP_PASS;
  if (!user || !pass) return false;
  const nodemailer = await import("nodemailer");
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST ?? "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: false,
    auth: { user, pass },
  });
  await transporter.sendMail({
    from: fromAddress().includes("@")
      ? fromAddress()
      : `ExlAthena Careers <${user}>`,
    to: input.to,
    subject: input.subject,
    text: input.text,
    html: input.html,
  });
  return true;
}

async function sendViaSes(input: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<boolean> {
  if (!process.env.CAREERS_FROM_EMAIL) return false;
  if (process.env.CAREERS_STORAGE_MODE === "local" && !process.env.FORCE_SES) {
    return false;
  }
  const { SESClient, SendEmailCommand } = await import("@aws-sdk/client-ses");
  const client = new SESClient({
    region: process.env.AWS_REGION ?? "us-east-1",
  });
  await client.send(
    new SendEmailCommand({
      Source: fromAddress(),
      Destination: { ToAddresses: [input.to] },
      Message: {
        Subject: { Data: input.subject },
        Body: {
          Text: { Data: input.text },
          Html: { Data: input.html },
        },
      },
    }),
  );
  return true;
}

async function deliverEmail(input: {
  to: string;
  subject: string;
  text: string;
  html: string;
  auditType: string;
  auditMeta?: Record<string, unknown>;
}): Promise<boolean> {
  try {
    if (await sendViaResend(input)) {
      await auditEmail(input.auditType, {
        channel: "resend",
        toDomain: input.to.split("@")[1] ?? "unknown",
        ...input.auditMeta,
      });
      return true;
    }
    if (await sendViaSmtp(input)) {
      await auditEmail(input.auditType, {
        channel: "smtp",
        toDomain: input.to.split("@")[1] ?? "unknown",
        ...input.auditMeta,
      });
      return true;
    }
    if (await sendViaSes(input)) {
      await auditEmail(input.auditType, {
        channel: "ses",
        toDomain: input.to.split("@")[1] ?? "unknown",
        ...input.auditMeta,
      });
      return true;
    }
    // Missing providers: audit only — do NOT pretend inbox delivery succeeded
    console.warn("[email] no provider configured; not delivered", {
      type: input.auditType,
      to: input.to,
      subject: input.subject,
    });
    await auditEmail(`${input.auditType}.skipped`, {
      channel: "none",
      reason: "RESEND_API_KEY or GMAIL_APP_PASSWORD required",
      toDomain: input.to.split("@")[1] ?? "unknown",
      subject: input.subject,
      ...input.auditMeta,
    });
    return false;
  } catch (e) {
    console.error("[email] failed", input.auditType, e);
    await auditEmail(`${input.auditType}.failed`, {
      toDomain: input.to.split("@")[1] ?? "unknown",
      error: e instanceof Error ? e.message : "send failed",
      ...input.auditMeta,
    });
    return false;
  }
}

/** Thank-you email to the candidate after submit. */
export async function sendCandidateThankYouEmail(
  input: ApplicationEmailInput,
): Promise<boolean> {
  const name = `${input.candidate.firstName} ${input.candidate.lastName}`.trim();
  const job = input.jobTitle ?? "the role you applied for";
  const trackUrl =
    input.trackingToken && input.jobSlug
      ? `${siteOrigin()}/careers/application/${encodeURIComponent(input.applicationId)}?token=${encodeURIComponent(input.trackingToken)}`
      : `${siteOrigin()}/careers`;

  const subject = `Thanks for applying to ExlAthena (${input.applicationId})`;
  const text = [
    `Hi ${name || "there"},`,
    ``,
    `Thank you for applying for ${job} at ExlAthena.`,
    `We received your application (${input.applicationId}) and will review it shortly.`,
    `Our recruiting team will contact you if there is a match.`,
    ``,
    `Track your application anytime:`,
    trackUrl,
    ``,
    `— ExlAthena Careers`,
  ].join("\n");

  const html = `
  <div style="font-family:IBM Plex Sans,Arial,sans-serif;line-height:1.55;color:#0a2540;max-width:560px">
    <p>Hi ${escapeHtml(name || "there")},</p>
    <p>Thank you for applying for <strong>${escapeHtml(job)}</strong> at ExlAthena.</p>
    <p>We received your application (<strong>${escapeHtml(input.applicationId)}</strong>) and will review it shortly. Our recruiting team will contact you if there is a match.</p>
    <p style="margin:24px 0">
      <a href="${trackUrl}" style="display:inline-block;background:#0a2540;color:#fff;text-decoration:none;padding:12px 18px;border-radius:999px;font-weight:600">
        Track your application
      </a>
    </p>
    <p style="color:#5b6b7c;font-size:13px">Keep this link private — it is your secure status access.</p>
    <p>— ExlAthena Careers</p>
  </div>`;

  return deliverEmail({
    to: input.candidate.email,
    subject,
    text,
    html,
    auditType: "email.application_candidate_thanks",
    auditMeta: { applicationId: input.applicationId },
  });
}

/** Notify company/HR with candidate summary + admin deep link. */
export async function sendCompanyApplicationEmail(
  input: ApplicationEmailInput,
): Promise<boolean> {
  const to = companyNotifyTo();
  if (!to) {
    await auditEmail("email.application_company_skipped", {
      reason: "NOTIFY_EMAIL unset",
      applicationId: input.applicationId,
    });
    return false;
  }

  const name = `${input.candidate.firstName} ${input.candidate.lastName}`.trim();
  const job = input.jobTitle ?? "Open role";
  const detailPath = `/careers/application/${encodeURIComponent(input.applicationId)}`;
  const viewUrl = `${siteOrigin()}/login?next=${encodeURIComponent(detailPath)}`;
  const adminUrl = `${siteOrigin()}/login?next=${encodeURIComponent("/admin")}`;

  const subject = `New application: ${name} — ${job} (${input.applicationId})`;
  const text = [
    `New ExlAthena careers application`,
    ``,
    `Application ID: ${input.applicationId}`,
    `Role: ${job}`,
    `Name: ${name}`,
    `Email: ${input.candidate.email}`,
    `Mobile: ${input.candidate.mobileE164 ?? "—"}`,
    `Location: ${input.candidate.currentLocation ?? "—"}`,
    `Skills: ${(input.skills ?? []).join(", ") || "—"}`,
    ``,
    `View candidate detail (sign in required):`,
    viewUrl,
    ``,
    `Admin dashboard:`,
    adminUrl,
  ].join("\n");

  const html = `
  <div style="font-family:IBM Plex Sans,Arial,sans-serif;line-height:1.55;color:#0a2540;max-width:600px">
    <p style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#5b6b7c;font-weight:700;margin:0 0 8px">New application</p>
    <h1 style="font-size:22px;margin:0 0 16px;color:#0a2540">${escapeHtml(name)}</h1>
    <p>Applied for <strong>${escapeHtml(job)}</strong></p>
    <table style="border-collapse:collapse;width:100%;margin:16px 0;font-size:14px">
      <tr><td style="padding:6px 0;color:#5b6b7c;width:140px">Application ID</td><td style="padding:6px 0"><strong>${escapeHtml(input.applicationId)}</strong></td></tr>
      <tr><td style="padding:6px 0;color:#5b6b7c">Email</td><td style="padding:6px 0">${escapeHtml(input.candidate.email)}</td></tr>
      <tr><td style="padding:6px 0;color:#5b6b7c">Mobile</td><td style="padding:6px 0">${escapeHtml(input.candidate.mobileE164 ?? "—")}</td></tr>
      <tr><td style="padding:6px 0;color:#5b6b7c">Location</td><td style="padding:6px 0">${escapeHtml(input.candidate.currentLocation ?? "—")}</td></tr>
      <tr><td style="padding:6px 0;color:#5b6b7c">Skills</td><td style="padding:6px 0">${escapeHtml((input.skills ?? []).join(", ") || "—")}</td></tr>
    </table>
    <p style="margin:28px 0 12px">
      <a href="${viewUrl}" style="display:inline-block;background:#0a2540;color:#fff;text-decoration:none;padding:14px 22px;border-radius:999px;font-weight:700">
        View candidate detail
      </a>
    </p>
    <p style="color:#5b6b7c;font-size:13px;margin:0">
      Opens the careers admin login, then the full candidate dossier (resume + A–Z profile). You must authenticate as admin/recruiter.
    </p>
    <p style="margin-top:18px;font-size:13px">
      <a href="${adminUrl}" style="color:#1b4f82">Open admin dashboard</a>
    </p>
  </div>`;

  return deliverEmail({
    to,
    subject,
    text,
    html,
    auditType: "email.application_company_notify",
    auditMeta: { applicationId: input.applicationId },
  });
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
