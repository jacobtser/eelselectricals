/**
 * Verified reviews (Customer Experience blueprint, part 2).
 *
 * Only a customer with a finished job or a delivered order can review, once,
 * through a private link that staff send them. Every genuine review is shown,
 * good or bad; staff can only hide one that is abusive or holds private data,
 * and must give the reason.
 */
import crypto from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { getSql } from "@/lib/db";
import { CacheTags, cachedRead, expireCache } from "./public-cache";

export const reviewServices = [
  { id: "home", label: "Home electrical" },
  { id: "solar", label: "Solar and backup" },
  { id: "commercial", label: "Commercial" },
  { id: "emergency", label: "Emergency" },
  { id: "testing", label: "Testing and safety" },
  { id: "shop", label: "Shop order" },
] as const;
export type ReviewService = (typeof reviewServices)[number]["id"];

export const ratingAspects = [
  { id: "onTime", label: "Arrived on time" },
  { id: "quality", label: "Quality of work" },
  { id: "communication", label: "Communication" },
  { id: "value", label: "Value for money" },
] as const;
export type Aspect = (typeof ratingAspects)[number]["id"];

export type ReviewRecord = {
  id: string;
  kind: "job" | "order";
  ref: string;
  service: ReviewService;
  status: "requested" | "published" | "hidden";
  requestedAt: string;
  submittedAt: string | null;
  name: string | null;
  area: string | null;
  overall: number | null;
  aspects: Partial<Record<Aspect, number>>;
  text: string | null;
  reply: string | null;
  replyAt: string | null;
  hideReason: string | null;
};

export type PublicReview = Pick<
  ReviewRecord,
  "id" | "service" | "submittedAt" | "name" | "area" | "overall" | "aspects" | "text" | "reply" | "replyAt"
>;

const hash = (token: string) => crypto.createHash("sha256").update(token).digest("hex");

declare global {
  var __eelsReviewsReady: boolean | undefined;
}

type Sql = NonNullable<Awaited<ReturnType<typeof getSql>>>;

async function ensure(sql: Sql) {
  if (globalThis.__eelsReviewsReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS reviews (
      id text PRIMARY KEY,
      kind text NOT NULL,
      ref text NOT NULL,
      service text NOT NULL,
      token_hash text UNIQUE NOT NULL,
      status text NOT NULL DEFAULT 'requested',
      requested_at timestamptz NOT NULL DEFAULT now(),
      submitted_at timestamptz,
      name text,
      area text,
      overall integer,
      aspects jsonb NOT NULL DEFAULT '{}'::jsonb,
      text text,
      reply text,
      reply_at timestamptz,
      hide_reason text
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS reviews_ref ON reviews (kind, ref)`;
  globalThis.__eelsReviewsReady = true;
}

type Stored = ReviewRecord & { tokenHash: string };

const FILE = path.join(process.cwd(), ".data", "reviews.json");
async function readFile(): Promise<Stored[]> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as Stored[];
  } catch {
    return [];
  }
}
async function writeFile(rows: Stored[]) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(rows, null, 2), "utf8");
}

function fromRow(r: Record<string, unknown>): Stored {
  const iso = (v: unknown) => (v ? new Date(String(v)).toISOString() : null);
  return {
    id: String(r.id),
    kind: r.kind === "order" ? "order" : "job",
    ref: String(r.ref),
    service: String(r.service) as ReviewService,
    status: String(r.status) as ReviewRecord["status"],
    tokenHash: String(r.token_hash),
    requestedAt: iso(r.requested_at) ?? new Date().toISOString(),
    submittedAt: iso(r.submitted_at),
    name: (r.name as string) ?? null,
    area: (r.area as string) ?? null,
    overall: r.overall === null || r.overall === undefined ? null : Number(r.overall),
    aspects: (typeof r.aspects === "string" ? JSON.parse(r.aspects) : r.aspects) as ReviewRecord["aspects"],
    text: (r.text as string) ?? null,
    reply: (r.reply as string) ?? null,
    replyAt: iso(r.reply_at),
    hideReason: (r.hide_reason as string) ?? null,
  };
}

function strip(r: Stored): ReviewRecord {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { tokenHash, ...rest } = r;
  return rest;
}

/**
 * Creates the private review link for a finished job or a delivered order.
 * Asking again before the customer has answered gives a fresh link and
 * cancels the old one. A job or order that already has a review cannot be
 * reviewed twice.
 */
export async function createReviewRequest(input: {
  kind: "job" | "order";
  ref: string;
  service: ReviewService;
}): Promise<{ token: string } | { error: string }> {
  const token = crypto.randomBytes(24).toString("base64url");
  const sql = await getSql();
  if (sql) {
    await ensure(sql);
    const existing = await sql`SELECT * FROM reviews WHERE kind = ${input.kind} AND ref = ${input.ref} LIMIT 1`;
    if (existing[0] && existing[0].status !== "requested") return { error: "This one already has a review." };
    if (existing[0]) {
      await sql`UPDATE reviews SET token_hash = ${hash(token)}, requested_at = now(), service = ${input.service} WHERE id = ${String(existing[0].id)}`;
    } else {
      await sql`
        INSERT INTO reviews (id, kind, ref, service, token_hash)
        VALUES (${crypto.randomUUID()}, ${input.kind}, ${input.ref}, ${input.service}, ${hash(token)})
      `;
    }
    return { token };
  }
  const rows = await readFile();
  const existing = rows.find((r) => r.kind === input.kind && r.ref === input.ref);
  if (existing && existing.status !== "requested") return { error: "This one already has a review." };
  if (existing) {
    existing.tokenHash = hash(token);
    existing.requestedAt = new Date().toISOString();
    existing.service = input.service;
  } else {
    rows.unshift({
      id: crypto.randomUUID(),
      kind: input.kind,
      ref: input.ref,
      service: input.service,
      status: "requested",
      tokenHash: hash(token),
      requestedAt: new Date().toISOString(),
      submittedAt: null,
      name: null,
      area: null,
      overall: null,
      aspects: {},
      text: null,
      reply: null,
      replyAt: null,
      hideReason: null,
    });
  }
  await writeFile(rows);
  return { token };
}

export async function getByToken(token: string): Promise<ReviewRecord | null> {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const h = hash(token);
  const sql = await getSql();
  if (sql) {
    await ensure(sql);
    const rows = await sql`SELECT * FROM reviews WHERE token_hash = ${h} LIMIT 1`;
    return rows[0] ? strip(fromRow(rows[0] as Record<string, unknown>)) : null;
  }
  const row = (await readFile()).find((r) => r.tokenHash === h);
  return row ? strip(row) : null;
}

async function submitReviewNow(
  token: string,
  input: { name: string; area: string; overall: number; aspects: Partial<Record<Aspect, number>>; text: string },
): Promise<"ok" | "invalid" | "used"> {
  const current = await getByToken(token);
  if (!current) return "invalid";
  if (current.status !== "requested") return "used";
  const sql = await getSql();
  if (sql) {
    const rows = await sql`
      UPDATE reviews SET status = 'published', submitted_at = now(), name = ${input.name}, area = ${input.area},
        overall = ${input.overall}, aspects = ${JSON.stringify(input.aspects)}::jsonb, text = ${input.text}
      WHERE token_hash = ${hash(token)} AND status = 'requested' RETURNING id
    `;
    return rows[0] ? "ok" : "used";
  }
  const rows = await readFile();
  const row = rows.find((r) => r.tokenHash === hash(token));
  if (!row || row.status !== "requested") return "used";
  Object.assign(row, {
    status: "published",
    submittedAt: new Date().toISOString(),
    name: input.name,
    area: input.area,
    overall: input.overall,
    aspects: input.aspects,
    text: input.text,
  });
  await writeFile(rows);
  return "ok";
}

export async function listReviews(opts: { publishedOnly?: boolean } = {}): Promise<ReviewRecord[]> {
  const sql = await getSql();
  let rows: Stored[];
  if (sql) {
    await ensure(sql);
    const result = opts.publishedOnly
      ? await sql`SELECT * FROM reviews WHERE status = 'published' ORDER BY submitted_at DESC LIMIT 500`
      : await sql`SELECT * FROM reviews ORDER BY COALESCE(submitted_at, requested_at) DESC LIMIT 500`;
    rows = result.map((r) => fromRow(r as Record<string, unknown>));
  } else {
    rows = (await readFile()).filter((r) => !opts.publishedOnly || r.status === "published");
    rows.sort((a, b) => (b.submittedAt ?? b.requestedAt).localeCompare(a.submittedAt ?? a.requestedAt));
  }
  return rows.map(strip);
}

export function toPublic(r: ReviewRecord): PublicReview {
  return {
    id: r.id,
    service: r.service,
    submittedAt: r.submittedAt,
    name: r.name,
    area: r.area,
    overall: r.overall,
    aspects: r.aspects,
    text: r.text,
    reply: r.reply,
    replyAt: r.replyAt,
  };
}

export function summarize(reviews: Pick<ReviewRecord, "overall">[]): { count: number; average: number | null } {
  const rated = reviews.filter((r) => typeof r.overall === "number");
  if (rated.length === 0) return { count: 0, average: null };
  const avg = rated.reduce((n, r) => n + (r.overall ?? 0), 0) / rated.length;
  return { count: rated.length, average: Math.round(avg * 10) / 10 };
}

async function replyToReviewNow(id: string, reply: string): Promise<boolean> {
  const sql = await getSql();
  if (sql) {
    await ensure(sql);
    const rows = await sql`UPDATE reviews SET reply = ${reply || null}, reply_at = ${reply ? new Date().toISOString() : null} WHERE id = ${id} AND status <> 'requested' RETURNING id`;
    return Boolean(rows[0]);
  }
  const rows = await readFile();
  const row = rows.find((r) => r.id === id && r.status !== "requested");
  if (!row) return false;
  row.reply = reply || null;
  row.replyAt = reply ? new Date().toISOString() : null;
  await writeFile(rows);
  return true;
}

/** Hide a review only for abuse or private details; the reason is kept. */
async function setHiddenNow(id: string, hidden: boolean, reason: string | null): Promise<boolean> {
  const status = hidden ? "hidden" : "published";
  const sql = await getSql();
  if (sql) {
    await ensure(sql);
    const rows = await sql`
      UPDATE reviews SET status = ${status}, hide_reason = ${hidden ? reason : null}
      WHERE id = ${id} AND status <> 'requested' RETURNING id
    `;
    return Boolean(rows[0]);
  }
  const rows = await readFile();
  const row = rows.find((r) => r.id === id && r.status !== "requested");
  if (!row) return false;
  row.status = status;
  row.hideReason = hidden ? reason : null;
  await writeFile(rows);
  return true;
}

/* Changes that public pages show: clear their shared cache (see public-cache.ts). */

export async function submitReview(...args: Parameters<typeof submitReviewNow>): Promise<Awaited<ReturnType<typeof submitReviewNow>>> {
  try {
    return await submitReviewNow(...args);
  } finally {
    expireCache(CacheTags.proof);
  }
}

export async function replyToReview(...args: Parameters<typeof replyToReviewNow>): Promise<Awaited<ReturnType<typeof replyToReviewNow>>> {
  try {
    return await replyToReviewNow(...args);
  } finally {
    expireCache(CacheTags.proof);
  }
}

export async function setHidden(...args: Parameters<typeof setHiddenNow>): Promise<Awaited<ReturnType<typeof setHiddenNow>>> {
  try {
    return await setHiddenNow(...args);
  } finally {
    expireCache(CacheTags.proof);
  }
}

/** Published reviews in their public form, from the shared cache (for /reviews). */
export const listPublishedReviewsCached = cachedRead("published-reviews-v1", CacheTags.proof, async () =>
  (await listReviews({ publishedOnly: true })).map(toPublic),
);
