import { promises as fs } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type {
  KnowledgeGapRecord,
  KnowledgeGapStatus,
  KnowledgeRecord,
  NewOrder,
  NewSubmission,
  OrderItem,
  OrderRecord,
  OrderStatus,
  SubmissionRecord,
  SubmissionStatus,
} from "./types";
import { contactRefPrefix, makeRef } from "./types";
import type postgres from "postgres";
import { CacheTags, expireCache } from "./public-cache";

/* -------------------------------------------------------------------------- */
/* Storage backend: Postgres (Neon / Vercel Postgres) with a JSON file        */
/* fallback for local development when DATABASE_URL is not configured.        */
/* -------------------------------------------------------------------------- */

type Sql = ReturnType<typeof postgres>;

declare global {
  var __pfSql: Sql | undefined;
  var __pfTableReady: boolean | undefined;
  var __pfOrdersTableReady: boolean | undefined;
  var __pfKnowledgeTableReady: boolean | undefined;
  var __pfProductImagesTableReady: boolean | undefined;
}

export async function getSql(): Promise<Sql | null> {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (globalThis.__pfSql) return globalThis.__pfSql;
  const { default: postgres } = await import("postgres");
  const needsSsl = !/localhost|127\.0\.0\.1/.test(url);
  const sql = postgres(url, {
    ssl: needsSsl ? "require" : false,
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
  });
  globalThis.__pfSql = sql;
  return sql;
}

/**
 * True when an error means the database can't be reached right now, for
 * example the free plan's monthly compute allowance is used up (Postgres code
 * 53000) or the connection timed out. Used to show staff a clear message.
 */
export function isDatabaseUnavailable(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: unknown; message?: unknown };
  const code = typeof e.code === "string" ? e.code : "";
  const message = typeof e.message === "string" ? e.message : "";
  return (
    code === "53000" ||
    code === "57P01" ||
    code === "CONNECT_TIMEOUT" ||
    code === "ECONNREFUSED" ||
    code === "ECONNRESET" ||
    code === "ETIMEDOUT" ||
    /exceeded the (compute time )?quota|CONNECT_TIMEOUT/i.test(message)
  );
}

export const DATABASE_UNAVAILABLE_MESSAGE =
  "Sign-in is paused because the team database isn't answering right now. Your account is safe. Please try again later.";

async function ensureTable(sql: Sql) {
  if (globalThis.__pfTableReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS submissions (
      id text PRIMARY KEY,
      ref text UNIQUE NOT NULL,
      type text NOT NULL,
      name text NOT NULL,
      email text NOT NULL,
      phone text NOT NULL,
      service_category text NOT NULL,
      service text,
      property_type text,
      address text,
      city text,
      latitude double precision,
      longitude double precision,
      preferred_date text,
      preferred_time text,
      urgency text NOT NULL,
      budget text,
      details text NOT NULL,
      photos jsonb,
      referral text,
      status text NOT NULL DEFAULT 'new',
      source text,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `;
  // Team portal: the staff member handling a request (technician "own jobs").
  await sql`ALTER TABLE submissions ADD COLUMN IF NOT EXISTS assigned_to text`;
  // Services blueprint: voice note from the three-step booking flow.
  await sql`ALTER TABLE submissions ADD COLUMN IF NOT EXISTS voice_note text`;
  globalThis.__pfTableReady = true;
}

async function ensureOrdersTable(sql: Sql) {
  if (globalThis.__pfOrdersTableReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS orders (
      id text PRIMARY KEY,
      reference text UNIQUE NOT NULL,
      status text NOT NULL DEFAULT 'pending',
      amount integer NOT NULL,
      currency text NOT NULL DEFAULT 'GHS',
      email text NOT NULL,
      name text NOT NULL,
      phone text NOT NULL,
      location text,
      fulfilment text NOT NULL,
      items jsonb NOT NULL,
      paystack_reference text,
      paid_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `;
  globalThis.__pfOrdersTableReady = true;
}

async function ensureKnowledgeTables(sql: Sql) {
  if (globalThis.__pfKnowledgeTableReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS knowledge_entries (
      id text PRIMARY KEY,
      question text NOT NULL,
      answer text NOT NULL,
      keywords text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS knowledge_gaps (
      id text PRIMARY KEY,
      question text NOT NULL,
      question_key text UNIQUE NOT NULL,
      status text NOT NULL DEFAULT 'open',
      count integer NOT NULL DEFAULT 1,
      answer text,
      created_at timestamptz NOT NULL DEFAULT now(),
      last_seen timestamptz NOT NULL DEFAULT now()
    )
  `;
  globalThis.__pfKnowledgeTableReady = true;
}

function parseOrderItems(value: unknown): OrderItem[] {
  if (Array.isArray(value)) return value as OrderItem[];
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value) as unknown;
      return Array.isArray(parsed) ? (parsed as OrderItem[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function rowToOrder(r: Record<string, unknown>): OrderRecord {
  return {
    id: String(r.id),
    reference: String(r.reference),
    status: (r.status as OrderStatus) ?? "pending",
    amount: Number(r.amount),
    currency: "GHS",
    email: String(r.email),
    name: String(r.name),
    phone: String(r.phone),
    location: (r.location as string) ?? null,
    fulfilment: String(r.fulfilment ?? "delivery-accra"),
    items: parseOrderItems(r.items),
    paystackReference: (r.paystack_reference as string) ?? null,
    paidAt: r.paid_at ? new Date(r.paid_at as string).toISOString() : null,
    createdAt: new Date(r.created_at as string).toISOString(),
    updatedAt: new Date(r.updated_at as string).toISOString(),
  };
}

function rowToRecord(r: Record<string, unknown>): SubmissionRecord {
  return {
    id: String(r.id),
    ref: String(r.ref),
    type: String(r.type),
    name: String(r.name),
    email: String(r.email),
    phone: String(r.phone),
    serviceCategory: String(r.service_category ?? r.serviceCategory ?? "other"),
    service: (r.service as string) ?? null,
    propertyType: (r.property_type as string) ?? null,
    address: (r.address as string) ?? null,
    city: (r.city as string) ?? null,
    latitude: r.latitude != null ? Number(r.latitude) : (r.lat != null ? Number(r.lat) : null),
    longitude: r.longitude != null ? Number(r.longitude) : (r.lng != null ? Number(r.lng) : null),
    preferredDate: (r.preferred_date as string) ?? null,
    preferredTime: (r.preferred_time as string) ?? null,
    urgency: String(r.urgency ?? "flexible"),
    budget: (r.budget as string) ?? null,
    details: String(r.details),
    photos: Array.isArray(r.photos) ? (r.photos as string[]) : (r.photos ? String(r.photos).split(',').filter(Boolean) : null),
    referral: (r.referral as string) ?? null,
    status: (r.status as SubmissionStatus) ?? "new",
    source: (r.source as string) ?? null,
    assignedTo: (r.assigned_to as string) ?? null,
    voiceNote: (r.voice_note as string) ?? (r.voiceNote as string) ?? null,
    createdAt: new Date(r.created_at as string).toISOString(),
    updatedAt: new Date(r.updated_at as string).toISOString(),
  };
}

function keywordList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).map((v) => v.trim()).filter(Boolean);
  if (typeof value === "string") {
    return value
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
}

function rowToKnowledge(r: Record<string, unknown>): KnowledgeRecord {
  return {
    id: String(r.id),
    question: String(r.question),
    answer: String(r.answer),
    keywords: keywordList(r.keywords),
    createdAt: new Date(r.created_at as string).toISOString(),
    updatedAt: new Date(r.updated_at as string).toISOString(),
  };
}

function rowToGap(r: Record<string, unknown>): KnowledgeGapRecord {
  return {
    id: String(r.id),
    question: String(r.question),
    questionKey: String(r.question_key ?? r.questionKey ?? ""),
    status: (r.status as KnowledgeGapStatus) ?? "open",
    count: Number(r.count ?? 1),
    answer: (r.answer as string) ?? null,
    createdAt: new Date(r.created_at as string).toISOString(),
    lastSeenAt: new Date((r.last_seen ?? r.lastSeenAt ?? r.created_at) as string).toISOString(),
  };
}

/* ------------------------------- JSON fallback ---------------------------- */

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "submissions.json");

async function readFileStore(): Promise<SubmissionRecord[]> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    return JSON.parse(raw) as SubmissionRecord[];
  } catch {
    return [];
  }
}

async function writeFileStore(rows: SubmissionRecord[]) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(rows, null, 2), "utf8");
}

const ORDERS_FILE = path.join(DATA_DIR, "orders.json");

async function readOrderStore(): Promise<OrderRecord[]> {
  try {
    const raw = await fs.readFile(ORDERS_FILE, "utf8");
    return JSON.parse(raw) as OrderRecord[];
  } catch {
    return [];
  }
}

async function writeOrderStore(rows: OrderRecord[]) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(ORDERS_FILE, JSON.stringify(rows, null, 2), "utf8");
}

const KNOWLEDGE_FILE = path.join(DATA_DIR, "knowledge.json");
const KNOWLEDGE_GAPS_FILE = path.join(DATA_DIR, "knowledge-gaps.json");

async function readKnowledgeStore(): Promise<KnowledgeRecord[]> {
  try {
    const raw = await fs.readFile(KNOWLEDGE_FILE, "utf8");
    return JSON.parse(raw) as KnowledgeRecord[];
  } catch {
    return [];
  }
}

async function writeKnowledgeStore(rows: KnowledgeRecord[]) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(KNOWLEDGE_FILE, JSON.stringify(rows, null, 2), "utf8");
}

async function readGapStore(): Promise<KnowledgeGapRecord[]> {
  try {
    const raw = await fs.readFile(KNOWLEDGE_GAPS_FILE, "utf8");
    return JSON.parse(raw) as KnowledgeGapRecord[];
  } catch {
    return [];
  }
}

async function writeGapStore(rows: KnowledgeGapRecord[]) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(KNOWLEDGE_GAPS_FILE, JSON.stringify(rows, null, 2), "utf8");
}

/* --------------------------------- Public API ----------------------------- */

export async function isPersistent(): Promise<boolean> {
  return Boolean(process.env.DATABASE_URL);
}

export async function createSubmission(
  data: NewSubmission,
  opts?: { contactRef?: boolean },
): Promise<SubmissionRecord> {
  const id = crypto.randomUUID();
  const ref = makeRef();
  const now = new Date().toISOString();
  const record: SubmissionRecord = {
    ...data,
    id,
    ref,
    status: "new",
    createdAt: now,
    updatedAt: now,
  };

  const sql = await getSql();

  // Contact Hub requests get a readable daily reference: EELS-YYMMDD-001.
  if (opts?.contactRef) {
    const prefix = contactRefPrefix();
    if (sql) {
      await ensureTable(sql);
      // Two requests in the same instant can pick the same number; the UNIQUE
      // constraint on ref rejects the second, which then retries.
      for (let attempt = 0; attempt < 6; attempt++) {
        const countRows = await sql`
          SELECT count(*)::int AS n FROM submissions WHERE ref LIKE ${prefix + "%"}
        `;
        const n = Number((countRows[0] as { n?: number } | undefined)?.n ?? 0) + 1 + attempt;
        record.ref = `${prefix}${String(n).padStart(3, "0")}`;
        try {
          await insertSubmission(sql, record);
          return record;
        } catch (err) {
          if ((err as { code?: string }).code !== "23505") throw err;
        }
      }
      record.ref = makeRef();
      await insertSubmission(sql, record);
      return record;
    }
    const rows = await readFileStore();
    const n = rows.filter((r) => r.ref.startsWith(prefix)).length + 1;
    record.ref = `${prefix}${String(n).padStart(3, "0")}`;
    rows.unshift(record);
    await writeFileStore(rows);
    return record;
  }

  if (sql) {
    await ensureTable(sql);
    await insertSubmission(sql, record);
    return record;
  }

  const rows = await readFileStore();
  rows.unshift(record);
  await writeFileStore(rows);
  return record;
}

async function insertSubmission(sql: Sql, record: SubmissionRecord) {
  await sql`
    INSERT INTO submissions (
      id, ref, type, name, email, phone, service_category, service,
      property_type, address, city, latitude, longitude, preferred_date, preferred_time,
      urgency, budget, details, photos, referral, status, source, created_at, updated_at, voice_note
    ) VALUES (
      ${record.id}, ${record.ref}, ${record.type}, ${record.name},
      ${record.email}, ${record.phone}, ${record.serviceCategory},
      ${record.service}, ${record.propertyType}, ${record.address},
      ${record.city}, ${record.latitude}, ${record.longitude}, ${record.preferredDate}, ${record.preferredTime},
      ${record.urgency}, ${record.budget}, ${record.details}, ${record.photos ? JSON.stringify(record.photos) : null}, ${record.referral},
      ${record.status}, ${record.source}, ${record.createdAt}, ${record.updatedAt}, ${record.voiceNote ?? null}
    )
  `;
}

/** Looks up one request by its reference (case-insensitive). */
export async function getSubmissionByRef(ref: string): Promise<SubmissionRecord | null> {
  const clean = ref.trim().toUpperCase();
  if (!clean) return null;
  const sql = await getSql();
  if (sql) {
    await ensureTable(sql);
    const rows = await sql`SELECT * FROM submissions WHERE upper(ref) = ${clean} LIMIT 1`;
    return rows[0] ? rowToRecord(rows[0] as Record<string, unknown>) : null;
  }
  const rows = await readFileStore();
  return rows.find((r) => r.ref.toUpperCase() === clean) ?? null;
}

export async function listSubmissions(opts?: {
  status?: string;
  q?: string;
  limit?: number;
}): Promise<SubmissionRecord[]> {
  const limit = Math.min(Math.max(opts?.limit ?? 200, 1), 1000);
  const sql = await getSql();

  if (sql) {
    await ensureTable(sql);
    const status = opts?.status && opts.status !== "all" ? opts.status : null;
    const q = opts?.q?.trim();
    const rows = await sql`
      SELECT * FROM submissions
      WHERE (${status}::text IS NULL OR status = ${status})
        AND (
          ${q ?? null}::text IS NULL
          OR name ILIKE ${"%" + (q ?? "") + "%"}
          OR email ILIKE ${"%" + (q ?? "") + "%"}
          OR phone ILIKE ${"%" + (q ?? "") + "%"}
          OR ref ILIKE ${"%" + (q ?? "") + "%"}
          OR referral ILIKE ${"%" + (q ?? "") + "%"}
          OR source ILIKE ${"%" + (q ?? "") + "%"}
          OR service ILIKE ${"%" + (q ?? "") + "%"}
          OR city ILIKE ${"%" + (q ?? "") + "%"}
          OR details ILIKE ${"%" + (q ?? "") + "%"}
        )
      ORDER BY created_at DESC
      LIMIT ${limit}
    `;
    return rows.map((r) => rowToRecord(r as Record<string, unknown>));
  }

  let rows = await readFileStore();
  if (opts?.status && opts.status !== "all") {
    rows = rows.filter((r) => r.status === opts.status);
  }
  const q = opts?.q?.trim().toLowerCase();
  if (q) {
    rows = rows.filter((r) =>
      [r.name, r.email, r.phone, r.ref, r.referral, r.source, r.details, r.service, r.city]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)),
    );
  }
  return rows.slice(0, limit);
}

export async function getSubmission(id: string): Promise<SubmissionRecord | null> {
  const sql = await getSql();
  if (sql) {
    await ensureTable(sql);
    const rows = await sql`SELECT * FROM submissions WHERE id = ${id} LIMIT 1`;
    return rows[0] ? rowToRecord(rows[0] as Record<string, unknown>) : null;
  }
  const rows = await readFileStore();
  return rows.find((r) => r.id === id) ?? null;
}

async function updateStatusNow(
  id: string,
  status: SubmissionStatus,
): Promise<SubmissionRecord | null> {
  const sql = await getSql();
  if (sql) {
    await ensureTable(sql);
    const rows = await sql`
      UPDATE submissions
      SET status = ${status}, updated_at = now()
      WHERE id = ${id}
      RETURNING *
    `;
    return rows[0] ? rowToRecord(rows[0] as Record<string, unknown>) : null;
  }
  const rows = await readFileStore();
  const idx = rows.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  rows[idx] = { ...rows[idx], status, updatedAt: new Date().toISOString() };
  await writeFileStore(rows);
  return rows[idx];
}

/** Sets (or clears) the staff member handling a request. */
export async function assignSubmission(
  id: string,
  staffId: string | null,
): Promise<SubmissionRecord | null> {
  const sql = await getSql();
  if (sql) {
    await ensureTable(sql);
    const rows = await sql`
      UPDATE submissions SET assigned_to = ${staffId}, updated_at = now()
      WHERE id = ${id} RETURNING *
    `;
    return rows[0] ? rowToRecord(rows[0] as Record<string, unknown>) : null;
  }
  const rows = await readFileStore();
  const idx = rows.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  rows[idx] = { ...rows[idx], assignedTo: staffId, updatedAt: new Date().toISOString() };
  await writeFileStore(rows);
  return rows[idx];
}

/** Open requests handled by one staff member, oldest first (technician home). */
export async function listAssignedSubmissions(staffId: string): Promise<SubmissionRecord[]> {
  const sql = await getSql();
  if (sql) {
    await ensureTable(sql);
    const rows = await sql`
      SELECT * FROM submissions
      WHERE assigned_to = ${staffId} AND status NOT IN ('completed', 'paid', 'cancelled')
      ORDER BY created_at ASC LIMIT 100
    `;
    return rows.map((r) => rowToRecord(r as Record<string, unknown>));
  }
  const rows = await readFileStore();
  return rows
    .filter((r) => r.assignedTo === staffId && !["completed", "paid", "cancelled"].includes(r.status))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

async function deleteSubmissionNow(id: string): Promise<boolean> {
  const sql = await getSql();
  if (sql) {
    await ensureTable(sql);
    const rows = await sql`DELETE FROM submissions WHERE id = ${id} RETURNING id`;
    return rows.length > 0;
  }
  const rows = await readFileStore();
  const next = rows.filter((r) => r.id !== id);
  if (next.length === rows.length) return false;
  await writeFileStore(next);
  return true;
}

export async function getStats(): Promise<Record<string, number>> {
  const rows = await listSubmissions({ limit: 1000 });
  const stats: Record<string, number> = { all: rows.length };
  for (const r of rows) {
    stats[r.status] = (stats[r.status] ?? 0) + 1;
  }
  return stats;
}

/* --------------------------------- Orders --------------------------------- */

export async function createOrder(data: NewOrder): Promise<OrderRecord> {
  const now = new Date().toISOString();
  const record: OrderRecord = {
    ...data,
    id: crypto.randomUUID(),
    status: "pending",
    paystackReference: null,
    paidAt: null,
    createdAt: now,
    updatedAt: now,
  };

  const sql = await getSql();
  if (sql) {
    await ensureOrdersTable(sql);
    await sql`
      INSERT INTO orders (
        id, reference, status, amount, currency, email, name, phone, location,
        fulfilment, items, paystack_reference, paid_at, created_at, updated_at
      ) VALUES (
        ${record.id}, ${record.reference}, ${record.status}, ${record.amount},
        ${record.currency}, ${record.email}, ${record.name}, ${record.phone},
        ${record.location}, ${record.fulfilment},
        ${JSON.stringify(record.items)}::jsonb, ${record.paystackReference},
        ${record.paidAt}, ${record.createdAt}, ${record.updatedAt}
      )
    `;
    return record;
  }

  const rows = await readOrderStore();
  rows.unshift(record);
  await writeOrderStore(rows);
  return record;
}

export async function getOrderByReference(
  reference: string,
): Promise<OrderRecord | null> {
  const sql = await getSql();
  if (sql) {
    await ensureOrdersTable(sql);
    const rows = await sql`
      SELECT * FROM orders WHERE reference = ${reference} LIMIT 1
    `;
    return rows[0] ? rowToOrder(rows[0] as Record<string, unknown>) : null;
  }
  const rows = await readOrderStore();
  return rows.find((r) => r.reference === reference) ?? null;
}

/** Idempotently marks an order paid. `changed` is false when it was already paid. */
export async function markOrderPaid(
  reference: string,
  paystackReference: string | null = null,
): Promise<{ order: OrderRecord | null; changed: boolean }> {
  const sql = await getSql();
  if (sql) {
    await ensureOrdersTable(sql);
    const updated = await sql`
      UPDATE orders
      SET status = 'paid',
          paystack_reference = ${paystackReference},
          paid_at = now(),
          updated_at = now()
      WHERE reference = ${reference} AND status IN ('pending', 'failed')
      RETURNING *
    `;
    if (updated[0]) {
      await afterPaid(reference);
      return {
        order: rowToOrder(updated[0] as Record<string, unknown>),
        changed: true,
      };
    }
    const existing = await sql`
      SELECT * FROM orders WHERE reference = ${reference} LIMIT 1
    `;
    return {
      order: existing[0]
        ? rowToOrder(existing[0] as Record<string, unknown>)
        : null,
      changed: false,
    };
  }

  const rows = await readOrderStore();
  const idx = rows.findIndex((r) => r.reference === reference);
  if (idx === -1) return { order: null, changed: false };
  if (rows[idx].status !== "pending" && rows[idx].status !== "failed") {
    return { order: rows[idx], changed: false };
  }
  rows[idx] = {
    ...rows[idx],
    status: "paid",
    paystackReference: paystackReference ?? rows[idx].paystackReference,
    paidAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await writeOrderStore(rows);
  await afterPaid(reference);
  return { order: rows[idx], changed: true };
}

/** Shop Link: once paid, held stock leaves the shelf for good. */
async function afterPaid(reference: string) {
  try {
    const { commitOrderStock } = await import("./shop/inventory");
    await commitOrderStock(reference);
  } catch (err) {
    console.error("[orders] could not update stock for paid order", reference, err);
  }
}

async function afterFailed(reference: string) {
  try {
    const { releaseOrderStock } = await import("./shop/inventory");
    await releaseOrderStock(reference);
  } catch (err) {
    console.error("[orders] could not release stock for order", reference, err);
  }
}

export async function markOrderFailed(reference: string): Promise<void> {
  const sql = await getSql();
  if (sql) {
    await ensureOrdersTable(sql);
    await sql`
      UPDATE orders
      SET status = 'failed', updated_at = now()
      WHERE reference = ${reference} AND status = 'pending'
    `;
    await afterFailed(reference);
    return;
  }
  const rows = await readOrderStore();
  const idx = rows.findIndex((r) => r.reference === reference);
  if (idx === -1 || rows[idx].status !== "pending") return;
  rows[idx] = {
    ...rows[idx],
    status: "failed",
    updatedAt: new Date().toISOString(),
  };
  await writeOrderStore(rows);
  await afterFailed(reference);
}

/**
 * Order steps after payment (Shop Link, flows C and F). Staff move a paid order
 * through packing and delivery; "cancelled" is allowed before payment or before
 * it leaves the shop. Refunds themselves are made in the Paystack dashboard.
 */
export const orderSteps = ["packing", "out_for_delivery", "ready_for_pickup", "delivered", "cancelled", "refunded"] as const;
export type OrderStep = (typeof orderSteps)[number];

export async function setOrderStep(reference: string, step: OrderStep): Promise<OrderRecord | null> {
  const sql = await getSql();
  if (sql) {
    await ensureOrdersTable(sql);
    const rows = await sql`
      UPDATE orders SET status = ${step}, updated_at = now()
      WHERE reference = ${reference} RETURNING *
    `;
    if (step === "cancelled") await afterFailed(reference);
    return rows[0] ? rowToOrder(rows[0] as Record<string, unknown>) : null;
  }
  const rows = await readOrderStore();
  const idx = rows.findIndex((r) => r.reference === reference);
  if (idx === -1) return null;
  rows[idx] = { ...rows[idx], status: step, updatedAt: new Date().toISOString() } as OrderRecord;
  await writeOrderStore(rows);
  if (step === "cancelled") await afterFailed(reference);
  return rows[idx];
}

export async function listOrders(opts?: { limit?: number }): Promise<OrderRecord[]> {
  const limit = Math.min(Math.max(opts?.limit ?? 200, 1), 500);
  const sql = await getSql();
  if (sql) {
    await ensureOrdersTable(sql);
    const rows = await sql`
      SELECT * FROM orders ORDER BY created_at DESC LIMIT ${limit}
    `;
    return rows.map((r) => rowToOrder(r as Record<string, unknown>));
  }
  const rows = await readOrderStore();
  return rows.slice(0, limit);
}

/* --------------------------- Assistant knowledge -------------------------- */

function cleanKnowledgeText(value: string, max: number): string {
  return value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function cleanKeywords(input: string[] | undefined): string {
  return (input ?? [])
    .map((keyword) => cleanKnowledgeText(keyword, 60))
    .filter(Boolean)
    .slice(0, 24)
    .join(", ");
}

function makeGapKey(question: string): string {
  return question
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .slice(0, 300);
}

export async function listKnowledgeEntries(): Promise<KnowledgeRecord[]> {
  const sql = await getSql();
  if (sql) {
    await ensureKnowledgeTables(sql);
    const rows = await sql`
      SELECT * FROM knowledge_entries ORDER BY updated_at DESC LIMIT 500
    `;
    return rows.map((r) => rowToKnowledge(r as Record<string, unknown>));
  }
  return (await readKnowledgeStore()).slice(0, 500);
}

async function createKnowledgeEntryNow(input: {
  question: string;
  answer: string;
  keywords?: string[];
}): Promise<KnowledgeRecord> {
  const now = new Date().toISOString();
  const record: KnowledgeRecord = {
    id: crypto.randomUUID(),
    question: cleanKnowledgeText(input.question, 500),
    answer: cleanKnowledgeText(input.answer, 4000),
    keywords: keywordList(cleanKeywords(input.keywords)),
    createdAt: now,
    updatedAt: now,
  };

  const sql = await getSql();
  if (sql) {
    await ensureKnowledgeTables(sql);
    await sql`
      INSERT INTO knowledge_entries (id, question, answer, keywords, created_at, updated_at)
      VALUES (
        ${record.id}, ${record.question}, ${record.answer},
        ${record.keywords.join(", ")}, ${record.createdAt}, ${record.updatedAt}
      )
    `;
    return record;
  }

  const rows = await readKnowledgeStore();
  rows.unshift(record);
  await writeKnowledgeStore(rows);
  return record;
}

async function updateKnowledgeEntryNow(
  id: string,
  input: { question?: string; answer?: string; keywords?: string[] },
): Promise<KnowledgeRecord | null> {
  const sql = await getSql();
  if (sql) {
    await ensureKnowledgeTables(sql);
    const existing = await sql`SELECT * FROM knowledge_entries WHERE id = ${id} LIMIT 1`;
    if (!existing[0]) return null;
    const current = rowToKnowledge(existing[0] as Record<string, unknown>);
    const question =
      input.question !== undefined
        ? cleanKnowledgeText(input.question, 500)
        : current.question;
    const answer =
      input.answer !== undefined ? cleanKnowledgeText(input.answer, 4000) : current.answer;
    const keywords =
      input.keywords !== undefined ? cleanKeywords(input.keywords) : current.keywords.join(", ");
    const rows = await sql`
      UPDATE knowledge_entries
      SET question = ${question}, answer = ${answer}, keywords = ${keywords}, updated_at = now()
      WHERE id = ${id}
      RETURNING *
    `;
    return rows[0] ? rowToKnowledge(rows[0] as Record<string, unknown>) : null;
  }

  const rows = await readKnowledgeStore();
  const idx = rows.findIndex((row) => row.id === id);
  if (idx === -1) return null;
  rows[idx] = {
    ...rows[idx],
    question:
      input.question !== undefined
        ? cleanKnowledgeText(input.question, 500)
        : rows[idx].question,
    answer:
      input.answer !== undefined ? cleanKnowledgeText(input.answer, 4000) : rows[idx].answer,
    keywords:
      input.keywords !== undefined ? keywordList(cleanKeywords(input.keywords)) : rows[idx].keywords,
    updatedAt: new Date().toISOString(),
  };
  await writeKnowledgeStore(rows);
  return rows[idx];
}

async function deleteKnowledgeEntryNow(id: string): Promise<boolean> {
  const sql = await getSql();
  if (sql) {
    await ensureKnowledgeTables(sql);
    const rows = await sql`DELETE FROM knowledge_entries WHERE id = ${id} RETURNING id`;
    return rows.length > 0;
  }
  const rows = await readKnowledgeStore();
  const next = rows.filter((row) => row.id !== id);
  if (next.length === rows.length) return false;
  await writeKnowledgeStore(next);
  return true;
}

/**
 * Records a question the assistant could not answer confidently. Only the
 * question text is stored — never a name, phone number or IP address.
 */
export async function recordKnowledgeGap(questionInput: string): Promise<void> {
  const question = cleanKnowledgeText(questionInput, 500);
  const questionKey = makeGapKey(question);
  if (!question || !questionKey) return;

  const sql = await getSql();
  if (sql) {
    await ensureKnowledgeTables(sql);
    await sql`
      INSERT INTO knowledge_gaps (id, question, question_key, status, count, created_at, last_seen)
      VALUES (${crypto.randomUUID()}, ${question}, ${questionKey}, 'open', 1, now(), now())
      ON CONFLICT (question_key) DO UPDATE SET
        count = knowledge_gaps.count + 1,
        question = EXCLUDED.question,
        last_seen = now()
    `;
    return;
  }

  const rows = await readGapStore();
  const existing = rows.find((row) => row.questionKey === questionKey);
  const now = new Date().toISOString();
  if (existing) {
    existing.count += 1;
    existing.question = question;
    existing.lastSeenAt = now;
  } else {
    rows.unshift({
      id: crypto.randomUUID(),
      question,
      questionKey,
      status: "open",
      count: 1,
      answer: null,
      createdAt: now,
      lastSeenAt: now,
    });
  }
  await writeGapStore(rows);
}

export async function listKnowledgeGaps(
  status: KnowledgeGapStatus | "all" = "open",
): Promise<KnowledgeGapRecord[]> {
  const sql = await getSql();
  if (sql) {
    await ensureKnowledgeTables(sql);
    const filter = status === "all" ? null : status;
    const rows = await sql`
      SELECT * FROM knowledge_gaps
      WHERE (${filter}::text IS NULL OR status = ${filter})
      ORDER BY count DESC, last_seen DESC
      LIMIT 200
    `;
    return rows.map((r) => rowToGap(r as Record<string, unknown>));
  }
  const rows = await readGapStore();
  const filtered = status === "all" ? rows : rows.filter((row) => row.status === status);
  return filtered
    .sort(
      (a, b) =>
        b.count - a.count || Date.parse(b.lastSeenAt) - Date.parse(a.lastSeenAt),
    )
    .slice(0, 200);
}

async function answerKnowledgeGapNow(
  id: string,
  answer: string,
  keywords?: string[],
): Promise<KnowledgeRecord | null> {
  const cleanAnswer = cleanKnowledgeText(answer, 4000);
  if (!cleanAnswer) return null;

  const sql = await getSql();
  if (sql) {
    await ensureKnowledgeTables(sql);
    const gaps = await sql`SELECT * FROM knowledge_gaps WHERE id = ${id} LIMIT 1`;
    if (!gaps[0]) return null;
    const gap = rowToGap(gaps[0] as Record<string, unknown>);
    const now = new Date().toISOString();
    const record: KnowledgeRecord = {
      id: crypto.randomUUID(),
      question: gap.question,
      answer: cleanAnswer,
      keywords: keywordList(cleanKeywords(keywords)),
      createdAt: now,
      updatedAt: now,
    };
    await sql`
      INSERT INTO knowledge_entries (id, question, answer, keywords, created_at, updated_at)
      VALUES (
        ${record.id}, ${record.question}, ${record.answer},
        ${record.keywords.join(", ")}, ${record.createdAt}, ${record.updatedAt}
      )
    `;
    await sql`
      UPDATE knowledge_gaps SET status = 'answered', answer = ${cleanAnswer}, last_seen = now()
      WHERE id = ${id}
    `;
    return record;
  }

  const gaps = await readGapStore();
  const gap = gaps.find((row) => row.id === id);
  if (!gap) return null;
  const now = new Date().toISOString();
  const record: KnowledgeRecord = {
    id: crypto.randomUUID(),
    question: gap.question,
    answer: cleanAnswer,
    keywords: keywordList(cleanKeywords(keywords)),
    createdAt: now,
    updatedAt: now,
  };
  const entries = await readKnowledgeStore();
  entries.unshift(record);
  await writeKnowledgeStore(entries);
  gap.status = "answered";
  gap.answer = cleanAnswer;
  gap.lastSeenAt = now;
  await writeGapStore(gaps);
  return record;
}

export async function dismissKnowledgeGap(id: string): Promise<boolean> {
  const sql = await getSql();
  if (sql) {
    await ensureKnowledgeTables(sql);
    const rows = await sql`
      UPDATE knowledge_gaps SET status = 'dismissed', last_seen = now()
      WHERE id = ${id}
      RETURNING id
    `;
    return rows.length > 0;
  }
  const rows = await readGapStore();
  const gap = rows.find((row) => row.id === id);
  if (!gap) return false;
  gap.status = "dismissed";
  gap.lastSeenAt = new Date().toISOString();
  await writeGapStore(rows);
  return true;
}

/* ----------------------------- Product photos ----------------------------- */
/* Maps a product slug to the photo shown in the shop (uploaded or generated). */

export type ProductImageRecord = {
  slug: string;
  url: string;
  source: "upload" | "ai" | "link";
  updatedAt: string;
};

const PRODUCT_IMAGES_FILE = path.join(DATA_DIR, "product-images.json");

async function ensureProductImagesTable(sql: Sql) {
  if (globalThis.__pfProductImagesTableReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS product_images (
      slug text PRIMARY KEY,
      url text NOT NULL,
      source text NOT NULL DEFAULT 'upload',
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `;
  globalThis.__pfProductImagesTableReady = true;
}

async function readProductImageStore(): Promise<ProductImageRecord[]> {
  try {
    return JSON.parse(await fs.readFile(PRODUCT_IMAGES_FILE, "utf8")) as ProductImageRecord[];
  } catch {
    return [];
  }
}

async function writeProductImageStore(rows: ProductImageRecord[]) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(PRODUCT_IMAGES_FILE, JSON.stringify(rows, null, 2), "utf8");
}

function rowToProductImage(r: Record<string, unknown>): ProductImageRecord {
  const source = r.source === "ai" ? "ai" : r.source === "link" ? "link" : "upload";
  return {
    slug: String(r.slug),
    url: String(r.url),
    source,
    updatedAt: new Date(r.updated_at as string).toISOString(),
  };
}

export async function listProductImages(): Promise<ProductImageRecord[]> {
  const sql = await getSql();
  if (sql) {
    await ensureProductImagesTable(sql);
    const rows = await sql`SELECT * FROM product_images`;
    return rows.map((r) => rowToProductImage(r as Record<string, unknown>));
  }
  return readProductImageStore();
}

export async function setProductImage(
  slug: string,
  url: string,
  source: "upload" | "ai" | "link",
): Promise<ProductImageRecord> {
  const record: ProductImageRecord = { slug, url, source, updatedAt: new Date().toISOString() };
  const sql = await getSql();
  if (sql) {
    await ensureProductImagesTable(sql);
    await sql`
      INSERT INTO product_images (slug, url, source, updated_at)
      VALUES (${slug}, ${url}, ${source}, now())
      ON CONFLICT (slug) DO UPDATE
      SET url = EXCLUDED.url, source = EXCLUDED.source, updated_at = now()
    `;
    return record;
  }
  const rows = (await readProductImageStore()).filter((row) => row.slug !== slug);
  rows.push(record);
  await writeProductImageStore(rows);
  return record;
}

export async function deleteProductImage(slug: string): Promise<boolean> {
  const sql = await getSql();
  if (sql) {
    await ensureProductImagesTable(sql);
    const rows = await sql`DELETE FROM product_images WHERE slug = ${slug} RETURNING slug`;
    return rows.length > 0;
  }
  const rows = await readProductImageStore();
  const next = rows.filter((row) => row.slug !== slug);
  if (next.length === rows.length) return false;
  await writeProductImageStore(next);
  return true;
}

/* Changes that public pages show: clear their shared cache (see public-cache.ts). */

export async function updateStatus(...args: Parameters<typeof updateStatusNow>): Promise<Awaited<ReturnType<typeof updateStatusNow>>> {
  try {
    return await updateStatusNow(...args);
  } finally {
    expireCache(CacheTags.proof);
  }
}

export async function deleteSubmission(...args: Parameters<typeof deleteSubmissionNow>): Promise<Awaited<ReturnType<typeof deleteSubmissionNow>>> {
  try {
    return await deleteSubmissionNow(...args);
  } finally {
    expireCache(CacheTags.proof);
  }
}

export async function createKnowledgeEntry(...args: Parameters<typeof createKnowledgeEntryNow>): Promise<Awaited<ReturnType<typeof createKnowledgeEntryNow>>> {
  try {
    return await createKnowledgeEntryNow(...args);
  } finally {
    expireCache(CacheTags.knowledge);
  }
}

export async function updateKnowledgeEntry(...args: Parameters<typeof updateKnowledgeEntryNow>): Promise<Awaited<ReturnType<typeof updateKnowledgeEntryNow>>> {
  try {
    return await updateKnowledgeEntryNow(...args);
  } finally {
    expireCache(CacheTags.knowledge);
  }
}

export async function deleteKnowledgeEntry(...args: Parameters<typeof deleteKnowledgeEntryNow>): Promise<Awaited<ReturnType<typeof deleteKnowledgeEntryNow>>> {
  try {
    return await deleteKnowledgeEntryNow(...args);
  } finally {
    expireCache(CacheTags.knowledge);
  }
}

export async function answerKnowledgeGap(...args: Parameters<typeof answerKnowledgeGapNow>): Promise<Awaited<ReturnType<typeof answerKnowledgeGapNow>>> {
  try {
    return await answerKnowledgeGapNow(...args);
  } finally {
    expireCache(CacheTags.knowledge);
  }
}
