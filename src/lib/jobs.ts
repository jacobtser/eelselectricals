/*
 * Job file (Services Redesign Blueprint, steps 4, 5 and 7).
 *
 * Every service request can grow a job file: the ten-stage tracker, the
 * approved quote, the technician, live photos, test results, materials,
 * extra-work approvals, notes and the handover pack. Quotes, the handover
 * pack, the dispatch board and the public Proof Scorecard all read this one
 * record, so nothing is typed twice.
 *
 * Customers open their job with a private signed link (no account needed);
 * the handover pack carries a short public code that only confirms the pack
 * is genuine.
 */
import crypto from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { getSql } from "./db";
import type { SubmissionRecord, SubmissionStatus } from "./types";
import { submissionStatuses } from "./types";

import { stageIndex, type JobFile, type JobStage } from "./job-stages";
import { CacheTags, expireCache } from "./public-cache";

export * from "./job-stages";

export function emptyJob(sub: Pick<SubmissionRecord, "id" | "ref">): JobFile {
  return {
    submissionId: sub.id,
    ref: sub.ref,
    stage: "received",
    stageTimes: {},
    quote: { amount: null, summary: "", sentAt: null, approvedAt: null, approvedName: null },
    technician: { staffId: null, name: "", certNo: "" },
    eta: "",
    photos: [],
    tests: [],
    materials: [],
    workDone: "",
    advice: "",
    warranty: "",
    nextService: "",
    extras: [],
    notes: [],
    handover: { code: null, issuedAt: null, customerName: null, customerSignedAt: null },
    firstReplyAt: null,
    arrivedAt: null,
    returnVisit: false,
    updatedAt: new Date().toISOString(),
  };
}

/* --------------------------------- Storage -------------------------------- */

declare global {
  var __eelsJobsReady: boolean | undefined;
}
type Sql = NonNullable<Awaited<ReturnType<typeof getSql>>>;

async function ensure(sql: Sql) {
  if (globalThis.__eelsJobsReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS service_jobs (
      submission_id text PRIMARY KEY,
      ref text UNIQUE NOT NULL,
      handover_code text UNIQUE,
      data jsonb NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `;
  globalThis.__eelsJobsReady = true;
}

const FILE = path.join(process.cwd(), ".data", "jobs.json");
async function readFileStore(): Promise<Record<string, JobFile>> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as Record<string, JobFile>;
  } catch {
    return {};
  }
}
async function writeFileStore(rows: Record<string, JobFile>) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(rows, null, 2), "utf8");
}

function parse(data: unknown, sub?: Pick<SubmissionRecord, "id" | "ref">): JobFile {
  const raw = (typeof data === "string" ? JSON.parse(data) : data) as Partial<JobFile>;
  // Older records gain any field added later.
  const base = emptyJob(sub ?? { id: String(raw.submissionId), ref: String(raw.ref) });
  return { ...base, ...raw, quote: { ...base.quote, ...raw.quote }, technician: { ...base.technician, ...raw.technician }, handover: { ...base.handover, ...raw.handover } };
}

export async function getJob(submissionId: string): Promise<JobFile | null> {
  const sql = await getSql();
  if (sql) {
    await ensure(sql);
    const rows = await sql`SELECT data FROM service_jobs WHERE submission_id = ${submissionId} LIMIT 1`;
    return rows[0] ? parse(rows[0].data) : null;
  }
  const rows = await readFileStore();
  return rows[submissionId] ? parse(rows[submissionId]) : null;
}

export async function listJobs(): Promise<JobFile[]> {
  const sql = await getSql();
  if (sql) {
    await ensure(sql);
    const rows = await sql`SELECT data FROM service_jobs ORDER BY updated_at DESC LIMIT 2000`;
    return rows.map((r) => parse(r.data));
  }
  return Object.values(await readFileStore()).map((r) => parse(r));
}

export async function getJobByHandoverCode(code: string): Promise<JobFile | null> {
  const clean = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{8,16}$/.test(clean)) return null;
  const sql = await getSql();
  if (sql) {
    await ensure(sql);
    const rows = await sql`SELECT data FROM service_jobs WHERE handover_code = ${clean} LIMIT 1`;
    return rows[0] ? parse(rows[0].data) : null;
  }
  return Object.values(await readFileStore()).map((r) => parse(r)).find((j) => j.handover.code === clean) ?? null;
}

async function save(job: JobFile): Promise<JobFile> {
  job.updatedAt = new Date().toISOString();
  const sql = await getSql();
  if (sql) {
    await ensure(sql);
    await sql`
      INSERT INTO service_jobs (submission_id, ref, handover_code, data, updated_at)
      VALUES (${job.submissionId}, ${job.ref}, ${job.handover.code}, ${JSON.stringify(job)}::jsonb, now())
      ON CONFLICT (submission_id) DO UPDATE
        SET data = EXCLUDED.data, handover_code = EXCLUDED.handover_code, updated_at = now()
    `;
    return job;
  }
  const rows = await readFileStore();
  rows[job.submissionId] = job;
  await writeFileStore(rows);
  return job;
}

/** Reads (or starts) the job file, applies `change`, and saves it. */
async function updateJobNow(
  sub: Pick<SubmissionRecord, "id" | "ref">,
  change: (job: JobFile) => void,
): Promise<JobFile> {
  const job = (await getJob(sub.id)) ?? emptyJob(sub);
  change(job);
  return save(job);
}

/** Moves the job to `stage` and records when it happened. */
export function setStage(job: JobFile, stage: JobStage) {
  job.stage = stage;
  job.stageTimes[stage] = job.stageTimes[stage] ?? new Date().toISOString();
  if (stage === "in_progress" && !job.arrivedAt) job.arrivedAt = new Date().toISOString();
}

/* ------------------------- Stage <-> request status ------------------------ */

const statusStage: Record<SubmissionStatus, JobStage | null> = {
  new: "received",
  contacted: "reviewed",
  quoted: "reviewed",
  scheduled: "scheduled",
  in_progress: "in_progress",
  completed: "handover",
  paid: "paid",
  cancelled: null,
};

const stageStatus: Record<JobStage, SubmissionStatus> = {
  received: "new",
  reviewed: "contacted",
  quote_approved: "quoted",
  scheduled: "scheduled",
  on_the_way: "scheduled",
  in_progress: "in_progress",
  testing: "in_progress",
  handover: "completed",
  paid: "paid",
  follow_up: "paid",
};

/** The request status a stage implies; only ever moves a request forward. */
export function statusForStage(current: SubmissionStatus, stage: JobStage): SubmissionStatus {
  if (current === "cancelled") return current;
  const next = stageStatus[stage];
  return submissionStatuses.indexOf(next) > submissionStatuses.indexOf(current) ? next : current;
}

/**
 * Keeps the job file in step when staff change a request's status in the
 * inbox: records the first reply and moves the stage forward, never back.
 */
export function syncFromStatus(job: JobFile, before: SubmissionStatus, after: SubmissionStatus) {
  if (before === "new" && after !== "new" && !job.firstReplyAt) job.firstReplyAt = new Date().toISOString();
  const target = statusStage[after];
  if (target && stageIndex(target) > stageIndex(job.stage)) setStage(job, target);
}

/** The stage customers see: the furthest of the job file and the request status. */
export function effectiveStage(sub: Pick<SubmissionRecord, "status">, job: JobFile | null): number {
  if (sub.status === "cancelled") return -1;
  const fromStatus = statusStage[sub.status];
  const a = fromStatus ? stageIndex(fromStatus) : 0;
  const b = job ? stageIndex(job.stage) : 0;
  return Math.max(a, b);
}

/* ------------------------------ Private links ------------------------------ */

function linkKey(): string | null {
  const raw = process.env.AUTH_SECRET?.trim();
  if (raw) return raw;
  // Never sign customer links with a known default on the live site.
  return process.env.NODE_ENV === "production" ? null : "eels-dev-secret-change-me-in-production-0123456789";
}

export function jobSignature(ref: string): string | null {
  const key = linkKey();
  if (!key) return null;
  return crypto.createHmac("sha256", key).update(`job:${ref.toUpperCase()}`).digest("base64url").slice(0, 22);
}

export function checkSignature(ref: string, sig: string | null | undefined): boolean {
  const want = jobSignature(ref);
  if (!want || !sig || sig.length !== want.length) return false;
  return crypto.timingSafeEqual(Buffer.from(want), Buffer.from(sig));
}

/** "/job/EELS-261222-001?k=…", or null when links cannot be signed. */
export function jobTrackerPath(ref: string): string | null {
  const sig = jobSignature(ref);
  return sig ? `/job/${encodeURIComponent(ref)}?k=${sig}` : null;
}

export function handoverPath(ref: string): string | null {
  const sig = jobSignature(ref);
  return sig ? `/handover/${encodeURIComponent(ref)}?k=${sig}` : null;
}

export function newHandoverCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(10);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

/* ------------------------------- Scorecard -------------------------------- */

export type Scorecard = {
  jobsHandedOver: number;
  replyMinutes: number | null;
  onTimePercent: number | null;
  firstVisitPercent: number | null;
  testedPercent: number | null;
  photosPerJob: number | null;
};

/** End hour of a booked window such as "8:00 – 10:00" or "Morning (7:00 – 11:00)". */
function windowEnd(date: string | null, time: string | null): Date | null {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const m = time?.match(/(\d{1,2}):(\d{2})\D*$/);
  const hour = m ? Number(m[1]) : 19;
  return new Date(`${date}T${String(hour).padStart(2, "0")}:${m ? m[2] : "00"}:00Z`); // Ghana = GMT
}

/**
 * The four dispatch numbers plus the public proofs, measured from real job
 * files only. `sinceIso` limits reply time to requests since then.
 */
export function scorecard(subs: SubmissionRecord[], jobs: JobFile[], sinceIso?: string): Scorecard {
  const byId = new Map(subs.map((s) => [s.id, s]));
  const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : null);

  const replies = jobs
    .map((j) => ({ j, s: byId.get(j.submissionId) }))
    .filter(({ j, s }) => s && j.firstReplyAt && (!sinceIso || s.createdAt >= sinceIso))
    .map(({ j, s }) => (Date.parse(j.firstReplyAt!) - Date.parse(s!.createdAt)) / 60000)
    .filter((m) => m >= 0);
  const done = jobs.filter((j) => stageIndex(j.stage) >= stageIndex("handover"));
  const timed = jobs
    .map((j) => ({ j, end: windowEnd(byId.get(j.submissionId)?.preferredDate ?? null, byId.get(j.submissionId)?.preferredTime ?? null) }))
    .filter(({ j, end }) => j.arrivedAt && end);

  return {
    jobsHandedOver: done.length,
    replyMinutes: replies.length ? Math.round(replies.reduce((a, b) => a + b, 0) / replies.length) : null,
    onTimePercent: pct(timed.filter(({ j, end }) => Date.parse(j.arrivedAt!) <= end!.getTime()).length, timed.length),
    firstVisitPercent: pct(done.filter((j) => !j.returnVisit).length, done.length),
    testedPercent: pct(done.filter((j) => j.tests.length > 0).length, done.length),
    photosPerJob: done.length ? Math.round((done.reduce((n, j) => n + j.photos.length, 0) / done.length) * 10) / 10 : null,
  };
}

/** Public numbers are printed only once there is enough real data behind them. */
export const SCORECARD_MIN_JOBS = 10;

/* Changes that public pages show: clear their shared cache (see public-cache.ts). */

export async function updateJob(...args: Parameters<typeof updateJobNow>): Promise<Awaited<ReturnType<typeof updateJobNow>>> {
  try {
    return await updateJobNow(...args);
  } finally {
    expireCache(CacheTags.proof);
  }
}
