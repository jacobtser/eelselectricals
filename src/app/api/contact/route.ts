import { NextResponse } from "next/server";
import { contactRequestSchema, fieldErrors, firstError } from "@/lib/validation";
import { createSubmission } from "@/lib/db";
import { dispatchNotifications } from "@/lib/notify";
import { normalizeGhanaPhone, openStatus, phoneKey } from "@/lib/contact";
import { clientIp, createRateLimiter, isSameOrigin } from "@/lib/security";

export const runtime = "nodejs";

/* Spam limits: 6 requests a minute per internet address, 5 an hour per phone. */
const ipLimited = createRateLimiter(60_000, 6);
const phoneLimited = createRateLimiter(60 * 60_000, 5);

const reasonLabel = {
  quote: "Quote request",
  solar: "Solar / EV enquiry",
  question: "Question / feedback",
} as const;

export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ ok: false, message: "Forbidden." }, { status: 403 });
  }
  if (ipLimited(clientIp(req))) {
    return NextResponse.json(
      { ok: false, message: "Too many requests. Please wait a minute and try again." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid request." }, { status: 400 });
  }

  const parsed = contactRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        message: firstError(parsed.error.issues),
        errors: fieldErrors(parsed.error.issues),
      },
      { status: 422 },
    );
  }
  const d = parsed.data;

  const phone = normalizeGhanaPhone(d.phone);
  if (!phone) {
    return NextResponse.json(
      {
        ok: false,
        message: "Enter a Ghana number such as 024 412 3456 or +233 24 412 3456.",
        errors: { phone: "Enter a Ghana number such as 024 412 3456 or +233 24 412 3456." },
      },
      { status: 422 },
    );
  }
  if (phoneLimited(phoneKey(phone))) {
    return NextResponse.json(
      {
        ok: false,
        message: "We already have several requests from this number. Please call us instead.",
      },
      { status: 429 },
    );
  }

  const isSolar = d.reason === "solar";
  const extra = [
    d.topic ? `Topic: ${d.topic}` : null,
    d.interest ? `Interested in: ${d.interest}` : null,
    d.contactMethod ? `Best way to reach: ${d.contactMethod}` : null,
    d.contactTime ? `Best time: ${d.contactTime}` : null,
  ].filter(Boolean);
  const details = [d.message, extra.length ? `\n${extra.join("\n")}` : ""].join("").trim();

  try {
    const record = await createSubmission(
      {
        type: d.reason === "question" ? "contact" : "quote",
        name: d.name,
        email: d.email ?? "",
        phone,
        serviceCategory: isSolar ? "solar-backup" : "other",
        service: isSolar ? d.interest || "Solar / EV" : d.serviceType || d.topic || null,
        propertyType: d.propertyType || null,
        address: null,
        city: d.area || null,
        latitude: null,
        longitude: null,
        preferredDate: null,
        preferredTime: d.contactTime || null,
        urgency: "flexible",
        budget: null,
        details,
        photos: d.photos && d.photos.length ? d.photos : null,
        referral: null,
        source: `contact-hub:${d.reason}`,
      },
      { contactRef: true },
    );

    // Owner alerts and the customer's email copy use the existing channels
    // (WhatsApp/SMS/email). A failed alert never fails the customer's request.
    await dispatchNotifications(record).catch((err) => {
      console.error("[/api/contact] notify failed", err);
    });

    const status = openStatus();
    return NextResponse.json({
      ok: true,
      result: {
        ref: record.ref,
        reason: reasonLabel[d.reason],
        open: status.open,
        replyPromise: status.replyPromise,
        emailed: Boolean(d.email),
      },
    });
  } catch (err) {
    console.error("[/api/contact] failed", err);
    return NextResponse.json(
      { ok: false, message: "Something went wrong on our side. Please call or WhatsApp us instead." },
      { status: 500 },
    );
  }
}
