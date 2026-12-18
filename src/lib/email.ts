import { site } from "./site";

export type MailInput = {
  /** null = no recipient configured; the send is skipped. */
  to: string | string[] | null;
  subject: string;
  html: string;
  replyTo?: string;
  text?: string;
};

export type MailResult = {
  ok: boolean;
  skipped?: boolean;
  channel: "resend" | "none";
  detail?: string;
};

const FROM =
  process.env.EMAIL_FROM ||
  `EELS Electrical <onboarding@resend.dev>`;

export function ownerEmail(): string | null {
  return process.env.OWNER_EMAIL?.trim() || site.email;
}

export async function sendMail(input: MailInput): Promise<MailResult> {
  if (!input.to || (Array.isArray(input.to) && input.to.length === 0)) {
    return { ok: false, skipped: true, channel: "none", detail: "no recipient configured" };
  }
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    return { ok: false, skipped: true, channel: "none", detail: "RESEND_API_KEY not set" };
  }
  try {
    const { Resend } = await import("resend");
    const resend = new Resend(key);
    const { error } = await resend.emails.send({
      from: FROM,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
      replyTo: input.replyTo || undefined,
    });
    if (error) return { ok: false, channel: "resend", detail: error.message };
    return { ok: true, channel: "resend" };
  } catch (err) {
    return { ok: false, channel: "resend", detail: String(err) };
  }
}
