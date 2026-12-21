import { NextResponse } from "next/server";
import { sessionWith } from "@/lib/auth";
import { isSameOrigin } from "@/lib/security";
import { sendOwnerSms } from "@/lib/sms";
import { sendOwnerWhatsApp } from "@/lib/whatsapp";
import { ownerEmail, sendMail } from "@/lib/email";
import { site } from "@/lib/site";

export const runtime = "nodejs";

const COOLDOWN_MS = 15_000;
const lastAlertAt = new Map<string, number>();

type RawOutcome = {
  ok: boolean;
  channel: string;
  detail?: string;
  skipped?: boolean;
};

type AlertOutcome = {
  status: "sent" | "skipped" | "failed";
  channel: string;
  detail?: string;
};

function toOutcome(raw: RawOutcome): AlertOutcome {
  if (raw.ok) return { status: "sent", channel: raw.channel };
  const skipped = Boolean(raw.skipped) || raw.channel === "none" || raw.channel === "manual";
  return {
    status: skipped ? "skipped" : "failed",
    channel: raw.channel,
    detail: raw.detail ? raw.detail.slice(0, 240) : undefined,
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Sends one test alert to the owner's configured SMS, WhatsApp and email
 * channels and reports which channels actually accepted it. Admin only.
 */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ ok: false, message: "Forbidden" }, { status: 403 });
  }
  const session = await sessionWith("settings", "view");
  if (!session) {
    return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
  }

  const now = Date.now();
  if (now - (lastAlertAt.get(session.user) ?? 0) < COOLDOWN_MS) {
    return NextResponse.json(
      { ok: false, message: "Please wait a few seconds before sending another test alert." },
      { status: 429 },
    );
  }
  lastAlertAt.set(session.user, now);
  if (lastAlertAt.size > 500) lastAlertAt.clear();

  const sentAt = new Date().toUTCString();
  const text = [
    "EELS website test alert",
    `Sent: ${sentAt}`,
    `Site: ${site.url}`,
    "If you received this, automatic owner alerts are working.",
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f5f8fc;font-family:Arial,Helvetica,sans-serif;color:#040a14">
  <div style="max-width:560px;margin:0 auto;padding:24px">
    <div style="background:#040a14;border-radius:14px 14px 0 0;padding:22px 24px;color:#fff">
      <div style="font-size:13px;letter-spacing:2px;text-transform:uppercase;color:#8cc4ff">EELS Electrical</div>
      <div style="font-size:22px;font-weight:700;margin-top:4px">Test alert received</div>
    </div>
    <div style="background:#fff;border-radius:0 0 14px 14px;padding:24px;border:1px solid #e1e8f0;border-top:none">
      <p style="font-size:15px;line-height:1.6;margin-top:0">
        Automatic EELS owner alerts are working. This message was sent from
        <strong>${escapeHtml(site.url)}</strong> on ${escapeHtml(sentAt)}.
      </p>
    </div>
  </div></body></html>`;

  const [smsRaw, whatsappRaw, emailRaw] = await Promise.all([
    sendOwnerSms(text),
    sendOwnerWhatsApp(text),
    sendMail({
      to: ownerEmail(),
      subject: "EELS test alert — notifications are working",
      text,
      html,
    }),
  ]);

  return NextResponse.json({
    ok: true,
    sentAt,
    sms: toOutcome(smsRaw),
    whatsapp: toOutcome(whatsappRaw),
    email: toOutcome(emailRaw),
  });
}
