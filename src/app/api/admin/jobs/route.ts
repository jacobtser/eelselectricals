import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { audit, sessionWith } from "@/lib/auth";
import { isSameOrigin } from "@/lib/security";
import { getSubmission, updateStatus } from "@/lib/db";
import { can } from "@/lib/staff/roles";
import { getStaff } from "@/lib/staff/store";
import { photoUrlRe } from "@/lib/validation";
import {
  isJobStage,
  newHandoverCode,
  photoStages,
  setStage,
  stageIndex,
  statusForStage,
  updateJob,
  type JobFile,
  type Material,
  type PhotoStage,
  type TestRow,
} from "@/lib/jobs";

export const runtime = "nodejs";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const money = (v: unknown) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(/[^\d.]/g, "")) : NaN;
  return Number.isFinite(n) && n > 0 && n < 100_000_000 ? Math.round(n) : null;
};

function fail(message: string, status = 422) {
  return NextResponse.json({ ok: false, message }, { status });
}

/**
 * Staff changes to a job file. Technicians may work on their own jobs only;
 * the price (quote) is set by people who can edit quotes.
 */
export async function PATCH(req: Request) {
  if (!isSameOrigin(req)) return fail("Forbidden", 403);
  const session = await sessionWith("quotes", "own");
  if (!session) return fail("Unauthorized", 401);

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const sub = typeof body.id === "string" ? await getSubmission(body.id) : null;
  if (!sub) return fail("Not found", 404);
  const editsAll = can(session.role, "quotes", "edit");
  if (!editsAll && sub.assignedTo !== session.id) return fail("Forbidden", 403);

  const action = str(body.action, 30);
  // Set inside the update callback, so kept on an object TypeScript does not narrow.
  const out = { problem: null as string | null, audit: "" };

  const job = await updateJob(sub, (j: JobFile) => {
    switch (action) {
      case "stage": {
        if (!isJobStage(body.stage)) return void (out.problem = "Unknown stage.");
        if (body.stage === "handover" && !j.handover.issuedAt) {
          return void (out.problem = "Issue the handover pack to finish the job.");
        }
        setStage(j, body.stage);
        out.audit = `stage → ${body.stage}`;
        return;
      }
      case "eta":
        j.eta = str(body.eta, 40);
        out.audit = `ETA ${j.eta || "cleared"}`;
        return;
      case "technician":
        j.technician.certNo = str(body.certNo, 40);
        out.audit = "technician details";
        return;
      case "quote": {
        if (!editsAll) return void (out.problem = "Only sales or a manager can set the price.");
        const amount = money(body.amount);
        const summary = str(body.summary, 1500);
        if (!amount || summary.length < 3) return void (out.problem = "Add the price in GHS and what it covers.");
        if (j.quote.approvedAt) return void (out.problem = "The customer already approved a quote. Use extra work for changes.");
        j.quote = { amount, summary, sentAt: new Date().toISOString(), approvedAt: null, approvedName: null };
        if (stageIndex(j.stage) < stageIndex("reviewed")) setStage(j, "reviewed");
        out.audit = `quote GHS ${amount}`;
        return;
      }
      case "photo-add": {
        const url = str(body.url, 500);
        const stage = (photoStages as readonly string[]).includes(String(body.stage)) ? (body.stage as PhotoStage) : "during";
        if (!photoUrlRe.test(url)) return void (out.problem = "That photo could not be added.");
        if (j.photos.length >= 60) return void (out.problem = "This job already has 60 photos.");
        j.photos.push({ url, stage, caption: str(body.caption, 120), at: new Date().toISOString(), publish: false });
        out.audit = `photo (${stage})`;
        return;
      }
      case "photo-remove":
        j.photos = j.photos.filter((p) => p.url !== body.url);
        out.audit = "photo removed";
        return;
      case "photo-publish": {
        // Only finished, tidy work goes on the public gallery, with permission.
        if (!editsAll) return void (out.problem = "A manager decides which photos are published.");
        const p = j.photos.find((x) => x.url === body.url);
        if (p) p.publish = Boolean(body.publish);
        out.audit = `photo ${body.publish ? "published" : "unpublished"}`;
        return;
      }
      case "tests": {
        const rows = Array.isArray(body.tests) ? (body.tests as Partial<TestRow>[]).slice(0, 40) : [];
        j.tests = rows
          .map((r) => ({
            circuit: str(r.circuit, 40),
            breaker: str(r.breaker, 12),
            insulation: str(r.insulation, 12),
            earthLoop: str(r.earthLoop, 12),
            rcdMs: str(r.rcdMs, 12),
            result: r.result === "pass" || r.result === "fix" ? r.result : "",
          }) satisfies TestRow)
          .filter((r) => r.circuit);
        out.audit = `${j.tests.length} test rows`;
        return;
      }
      case "materials": {
        const rows = Array.isArray(body.materials) ? (body.materials as Partial<Material>[]).slice(0, 60) : [];
        j.materials = rows
          .map((r) => ({ name: str(r.name, 80), brand: str(r.brand, 40), warranty: str(r.warranty, 40) }))
          .filter((r) => r.name);
        out.audit = `${j.materials.length} materials`;
        return;
      }
      case "report":
        j.workDone = str(body.workDone, 2000);
        j.advice = str(body.advice, 2000);
        j.warranty = str(body.warranty, 120);
        j.nextService = str(body.nextService, 40);
        j.returnVisit = Boolean(body.returnVisit);
        out.audit = "work report";
        return;
      case "extra": {
        const text = str(body.text, 500);
        if (text.length < 3) return void (out.problem = "Describe the extra work.");
        j.extras.push({
          id: crypto.randomUUID(),
          text,
          amount: money(body.amount),
          status: "pending",
          at: new Date().toISOString(),
          decidedAt: null,
        });
        out.audit = "extra work requested";
        return;
      }
      case "note": {
        const text = str(body.text, 1000);
        if (text.length < 2) return void (out.problem = "Write a note first.");
        j.notes.push({ from: "team", name: session.name, text, at: new Date().toISOString() });
        out.audit = "note";
        return;
      }
      case "handover": {
        if (!j.workDone) return void (out.problem = "Write what was done before issuing the pack.");
        if (j.tests.length === 0 && body.untested !== true) {
          return void (out.problem = "No test results yet. Every job is tested before handover.");
        }
        j.handover.code = j.handover.code ?? newHandoverCode();
        j.handover.issuedAt = new Date().toISOString();
        setStage(j, "handover");
        out.audit = `handover pack ${j.handover.code}`;
        return;
      }
      default:
        out.problem = "Unknown action.";
    }
  });
  if (out.problem) return fail(out.problem);

  // The technician on the pack is the person the job is assigned to.
  if (sub.assignedTo && !job.technician.staffId) {
    const tech = await getStaff(sub.assignedTo);
    if (tech) {
      await updateJob(sub, (j) => {
        j.technician.staffId = tech.id;
        j.technician.name = tech.name;
      });
    }
  }

  const next = statusForStage(sub.status, job.stage);
  if (action === "quote" && sub.status !== "cancelled" && ["new", "contacted"].includes(sub.status)) {
    await updateStatus(sub.id, "quoted");
  } else if (next !== sub.status) {
    await updateStatus(sub.id, next);
  }
  await audit(session, "Job file updated", `${sub.ref}: ${out.audit}`);
  return NextResponse.json({ ok: true, job });
}
