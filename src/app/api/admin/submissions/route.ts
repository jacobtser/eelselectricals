import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { isSameOrigin } from "@/lib/security";
import { createSubmission, deleteSubmission, getStats, listSubmissions, updateStatus } from "@/lib/db";
import { normalizeGhanaPhone } from "@/lib/contact";
import { submissionStatuses, type SubmissionStatus } from "@/lib/types";

export const runtime = "nodejs";

async function guard(req: Request) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ ok: false, message: "Forbidden" }, { status: 403 });
  }
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
  }
  return null;
}

export async function GET(req: Request) {
  const denied = await guard(req);
  if (denied) return denied;

  const url = new URL(req.url);
  const status = url.searchParams.get("status") ?? "all";
  const q = url.searchParams.get("q") ?? "";

  const [rows, stats] = await Promise.all([listSubmissions({ status, q }), getStats()]);
  return NextResponse.json({ ok: true, rows, stats });
}

export async function PATCH(req: Request) {
  const denied = await guard(req);
  if (denied) return denied;

  const body = (await req.json().catch(() => ({}))) as { id?: string; status?: string };
  if (!body.id || !body.status || !submissionStatuses.includes(body.status as SubmissionStatus)) {
    return NextResponse.json({ ok: false, message: "Invalid payload" }, { status: 400 });
  }
  const updated = await updateStatus(body.id, body.status as SubmissionStatus);
  if (!updated) {
    return NextResponse.json({ ok: false, message: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, row: updated });
}

export async function DELETE(req: Request) {
  const denied = await guard(req);
  if (denied) return denied;

  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id) return NextResponse.json({ ok: false, message: "Missing id" }, { status: 400 });
  const done = await deleteSubmission(id);
  return NextResponse.json({ ok: done });
}

/** "Add call": staff log a phone call so it joins the same list as web requests. */
export async function POST(req: Request) {
  const denied = await guard(req);
  if (denied) return denied;

  const body = (await req.json().catch(() => ({}))) as {
    name?: unknown;
    phone?: unknown;
    details?: unknown;
    kind?: unknown;
  };
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
  const phone = typeof body.phone === "string" ? normalizeGhanaPhone(body.phone) : null;
  const details = typeof body.details === "string" ? body.details.trim().slice(0, 2000) : "";
  const kind = body.kind === "quote" ? "quote" : "contact";
  if (name.length < 2 || !phone || details.length < 3) {
    return NextResponse.json(
      { ok: false, message: "Add a name, a Ghana phone number and a short note." },
      { status: 422 },
    );
  }
  const row = await createSubmission(
    {
      type: kind,
      name,
      email: "",
      phone,
      serviceCategory: "other",
      service: "Phone call",
      propertyType: null,
      address: null,
      city: null,
      latitude: null,
      longitude: null,
      preferredDate: null,
      preferredTime: null,
      urgency: "flexible",
      budget: null,
      details,
      photos: null,
      referral: null,
      source: "phone-call",
    },
    { contactRef: true },
  );
  return NextResponse.json({ ok: true, row });
}
