import { NextResponse } from "next/server";
import { audit, sessionWith } from "@/lib/auth";
import { isSameOrigin } from "@/lib/security";
import {
  assignSubmission,
  createSubmission,
  deleteSubmission,
  getStats,
  getSubmission,
  listSubmissions,
  updateStatus,
} from "@/lib/db";
import { submissionStatuses, type SubmissionStatus } from "@/lib/types";
import { normalizeGhanaPhone } from "@/lib/contact";
import { getStaff } from "@/lib/staff/store";
import { can, type Level } from "@/lib/staff/roles";
import { syncFromStatus, updateJob } from "@/lib/jobs";

export const runtime = "nodejs";

function forbidden() {
  return NextResponse.json({ ok: false, message: "Forbidden" }, { status: 403 });
}

async function guard(req: Request, level: Level) {
  if (!isSameOrigin(req)) return { denied: forbidden(), session: null };
  const session = await sessionWith("quotes", level);
  if (!session) {
    return {
      denied: NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 }),
      session: null,
    };
  }
  return { denied: null, session };
}

export async function GET(req: Request) {
  const { denied } = await guard(req, "view");
  if (denied) return denied;

  const url = new URL(req.url);
  const status = url.searchParams.get("status") ?? "all";
  const q = url.searchParams.get("q") ?? "";

  const [rows, stats] = await Promise.all([listSubmissions({ status, q }), getStats()]);
  return NextResponse.json({ ok: true, rows, stats });
}

/**
 * Change a request's status, or who handles it. Technicians may update the
 * status of their own jobs only.
 */
export async function PATCH(req: Request) {
  const { denied, session } = await guard(req, "own");
  if (denied || !session) return denied;

  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    status?: string;
    assignTo?: string | null;
  };
  if (!body.id) return NextResponse.json({ ok: false, message: "Invalid payload" }, { status: 400 });
  const current = await getSubmission(body.id);
  if (!current) return NextResponse.json({ ok: false, message: "Not found" }, { status: 404 });
  const editsAll = can(session.role, "quotes", "edit");
  if (!editsAll && current.assignedTo !== session.id) return forbidden();

  if (body.assignTo !== undefined) {
    if (!editsAll) return forbidden();
    const staffId = body.assignTo || null;
    const staff = staffId ? await getStaff(staffId) : null;
    if (staffId && (!staff || staff.status !== "active")) {
      return NextResponse.json({ ok: false, message: "That team member was not found." }, { status: 422 });
    }
    const row = await assignSubmission(body.id, staffId);
    await audit(session, "Request assigned", `${current.ref} → ${staff?.name ?? "nobody"}`);
    return NextResponse.json({ ok: true, row });
  }

  if (!body.status || !submissionStatuses.includes(body.status as SubmissionStatus)) {
    return NextResponse.json({ ok: false, message: "Invalid payload" }, { status: 400 });
  }
  const updated = await updateStatus(body.id, body.status as SubmissionStatus);
  if (!updated) {
    return NextResponse.json({ ok: false, message: "Not found" }, { status: 404 });
  }
  await updateJob(current, (job) => syncFromStatus(job, current.status, updated.status)).catch((err) =>
    console.error("[submissions] job file sync failed", err),
  );
  await audit(session, "Request status changed", `${current.ref}: ${current.status} → ${updated.status}`);
  return NextResponse.json({ ok: true, row: updated });
}

export async function DELETE(req: Request) {
  const { denied, session } = await guard(req, "full");
  if (denied || !session) return denied;

  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id) return NextResponse.json({ ok: false, message: "Missing id" }, { status: 400 });
  const current = await getSubmission(id);
  const done = await deleteSubmission(id);
  if (done) await audit(session, "Request deleted", current?.ref ?? id);
  return NextResponse.json({ ok: done });
}

/** "Add call": staff log a phone call so it joins the same list as web requests. */
export async function POST(req: Request) {
  const { denied, session } = await guard(req, "edit");
  if (denied || !session) return denied;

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
      source: `phone-call:${session.name}`,
    },
    { contactRef: true },
  );
  await audit(session, "Call logged", row.ref);
  return NextResponse.json({ ok: true, row });
}
