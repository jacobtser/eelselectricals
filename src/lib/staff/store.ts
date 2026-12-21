import { promises as fs } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { getSql } from "../db";
import type { Role } from "./roles";

/* -------------------------------------------------------------------------- */
/* Team portal storage: Postgres when DATABASE_URL is set, otherwise JSON      */
/* files in .data/ (local development only), the same as the rest of the site. */
/* -------------------------------------------------------------------------- */

export type StaffStatus = "active" | "invited" | "disabled";

export type StaffUser = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  status: StaffStatus;
  passwordHash: string | null;
  /** Authenticator key, encrypted (see crypto.encrypt). */
  totpSecret: string | null;
  totpEnabled: boolean;
  /** Last authenticator time-step used, so a code works only once. */
  totpLastStep: number;
  backupCodeHashes: string[];
  failedCount: number;
  lockedUntil: string | null;
  /** Raised to end every session at once ("Sign out all devices"). */
  sessionVersion: number;
  lastActiveAt: string | null;
  rulesAcceptedAt: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type TokenKind = "invite" | "reset";

export type StaffToken = {
  hash: string;
  userId: string;
  kind: TokenKind;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
};

export type StaffDevice = {
  id: string;
  userId: string;
  tokenHash: string;
  label: string;
  createdAt: string;
  expiresAt: string;
  lastSeenAt: string;
};

export type StaffPasskey = {
  /** WebAuthn credential id (base64url). */
  id: string;
  userId: string;
  publicKey: string;
  counter: number;
  transports: string[];
  label: string;
  createdAt: string;
  lastUsedAt: string | null;
};

export type ActivityEntry = {
  id: string;
  at: string;
  actorId: string | null;
  actorName: string;
  action: string;
  detail: string;
  ip: string;
  device: string;
};

declare global {
  var __eelsStaffTablesReady: boolean | undefined;
}

type Sql = NonNullable<Awaited<ReturnType<typeof getSql>>>;

async function ready(): Promise<Sql | null> {
  const sql = await getSql();
  if (!sql || globalThis.__eelsStaffTablesReady) return sql;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_users (
      id text PRIMARY KEY,
      name text NOT NULL,
      email text UNIQUE NOT NULL,
      phone text NOT NULL DEFAULT '',
      role text NOT NULL,
      status text NOT NULL,
      password_hash text,
      totp_secret text,
      totp_enabled boolean NOT NULL DEFAULT false,
      totp_last_step bigint NOT NULL DEFAULT 0,
      backup_code_hashes jsonb NOT NULL DEFAULT '[]'::jsonb,
      failed_count int NOT NULL DEFAULT 0,
      locked_until timestamptz,
      session_version int NOT NULL DEFAULT 1,
      last_active_at timestamptz,
      rules_accepted_at timestamptz,
      created_by text,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_tokens (
      hash text PRIMARY KEY,
      user_id text NOT NULL,
      kind text NOT NULL,
      expires_at timestamptz NOT NULL,
      used_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_devices (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      token_hash text UNIQUE NOT NULL,
      label text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      expires_at timestamptz NOT NULL,
      last_seen_at timestamptz NOT NULL DEFAULT now()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_activity (
      id text PRIMARY KEY,
      at timestamptz NOT NULL DEFAULT now(),
      actor_id text,
      actor_name text NOT NULL,
      action text NOT NULL,
      detail text NOT NULL DEFAULT '',
      ip text NOT NULL DEFAULT '',
      device text NOT NULL DEFAULT ''
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS staff_activity_at_idx ON staff_activity (at DESC)`;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_passkeys (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      public_key text NOT NULL,
      counter bigint NOT NULL DEFAULT 0,
      transports jsonb NOT NULL DEFAULT '[]'::jsonb,
      label text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      last_used_at timestamptz
    )
  `;
  // The activity log is append-only: the database itself refuses edits and deletes.
  await sql`
    CREATE OR REPLACE FUNCTION staff_activity_read_only() RETURNS trigger AS $$
    BEGIN
      RAISE EXCEPTION 'The staff activity log cannot be changed or deleted';
    END
    $$ LANGUAGE plpgsql
  `;
  await sql`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'staff_activity_no_change') THEN
        CREATE TRIGGER staff_activity_no_change BEFORE UPDATE OR DELETE ON staff_activity
        FOR EACH ROW EXECUTE FUNCTION staff_activity_read_only();
      END IF;
    END $$
  `;
  globalThis.__eelsStaffTablesReady = true;
  return sql;
}

/* ------------------------------- File fallback ---------------------------- */

const DATA_DIR = path.join(process.cwd(), ".data");
const files = {
  users: path.join(DATA_DIR, "staff-users.json"),
  tokens: path.join(DATA_DIR, "staff-tokens.json"),
  devices: path.join(DATA_DIR, "staff-devices.json"),
  activity: path.join(DATA_DIR, "staff-activity.json"),
  passkeys: path.join(DATA_DIR, "staff-passkeys.json"),
};

async function readJson<T>(file: string): Promise<T[]> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as T[];
  } catch {
    return [];
  }
}

async function writeJson<T>(file: string, rows: T[]) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(file, JSON.stringify(rows, null, 2), "utf8");
}

/* --------------------------------- Mapping -------------------------------- */

const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);

function rowToUser(r: Record<string, unknown>): StaffUser {
  return {
    id: String(r.id),
    name: String(r.name),
    email: String(r.email),
    phone: String(r.phone ?? ""),
    role: r.role as Role,
    status: r.status as StaffStatus,
    passwordHash: (r.password_hash as string) ?? null,
    totpSecret: (r.totp_secret as string) ?? null,
    totpEnabled: Boolean(r.totp_enabled),
    totpLastStep: Number(r.totp_last_step ?? 0),
    backupCodeHashes: Array.isArray(r.backup_code_hashes) ? (r.backup_code_hashes as string[]) : [],
    failedCount: Number(r.failed_count ?? 0),
    lockedUntil: iso(r.locked_until),
    sessionVersion: Number(r.session_version ?? 1),
    lastActiveAt: iso(r.last_active_at),
    rulesAcceptedAt: iso(r.rules_accepted_at),
    createdBy: (r.created_by as string) ?? null,
    createdAt: iso(r.created_at) ?? new Date().toISOString(),
    updatedAt: iso(r.updated_at) ?? new Date().toISOString(),
  };
}

/* ---------------------------------- Users --------------------------------- */

export async function countStaff(): Promise<number> {
  const sql = await ready();
  if (sql) {
    const rows = await sql`SELECT count(*)::int AS n FROM staff_users`;
    return Number((rows[0] as { n: number }).n);
  }
  return (await readJson<StaffUser>(files.users)).length;
}

export async function listStaff(): Promise<StaffUser[]> {
  const sql = await ready();
  if (sql) {
    const rows = await sql`SELECT * FROM staff_users ORDER BY created_at ASC`;
    return rows.map((r) => rowToUser(r as Record<string, unknown>));
  }
  return readJson<StaffUser>(files.users);
}

export async function getStaff(id: string): Promise<StaffUser | null> {
  const sql = await ready();
  if (sql) {
    const rows = await sql`SELECT * FROM staff_users WHERE id = ${id} LIMIT 1`;
    return rows[0] ? rowToUser(rows[0] as Record<string, unknown>) : null;
  }
  return (await readJson<StaffUser>(files.users)).find((u) => u.id === id) ?? null;
}

export async function getStaffByEmail(email: string): Promise<StaffUser | null> {
  const clean = email.trim().toLowerCase();
  const sql = await ready();
  if (sql) {
    const rows = await sql`SELECT * FROM staff_users WHERE email = ${clean} LIMIT 1`;
    return rows[0] ? rowToUser(rows[0] as Record<string, unknown>) : null;
  }
  return (await readJson<StaffUser>(files.users)).find((u) => u.email === clean) ?? null;
}

export async function createStaff(input: {
  name: string;
  email: string;
  phone: string;
  role: Role;
  status: StaffStatus;
  passwordHash?: string | null;
  createdBy: string | null;
}): Promise<StaffUser> {
  const now = new Date().toISOString();
  const user: StaffUser = {
    id: crypto.randomUUID(),
    name: input.name,
    email: input.email.trim().toLowerCase(),
    phone: input.phone,
    role: input.role,
    status: input.status,
    passwordHash: input.passwordHash ?? null,
    totpSecret: null,
    totpEnabled: false,
    totpLastStep: 0,
    backupCodeHashes: [],
    failedCount: 0,
    lockedUntil: null,
    sessionVersion: 1,
    lastActiveAt: null,
    rulesAcceptedAt: null,
    createdBy: input.createdBy,
    createdAt: now,
    updatedAt: now,
  };
  const sql = await ready();
  if (sql) {
    await sql`
      INSERT INTO staff_users (id, name, email, phone, role, status, password_hash, created_by, created_at, updated_at)
      VALUES (${user.id}, ${user.name}, ${user.email}, ${user.phone}, ${user.role}, ${user.status},
              ${user.passwordHash}, ${user.createdBy}, ${now}, ${now})
    `;
    return user;
  }
  const rows = await readJson<StaffUser>(files.users);
  if (rows.some((u) => u.email === user.email)) throw new Error("duplicate email");
  rows.push(user);
  await writeJson(files.users, rows);
  return user;
}

type UserPatch = Partial<
  Pick<
    StaffUser,
    | "name"
    | "phone"
    | "role"
    | "status"
    | "passwordHash"
    | "totpSecret"
    | "totpEnabled"
    | "totpLastStep"
    | "backupCodeHashes"
    | "failedCount"
    | "lockedUntil"
    | "lastActiveAt"
    | "rulesAcceptedAt"
  >
> & { bumpSessionVersion?: boolean };

export async function updateStaff(id: string, patch: UserPatch): Promise<StaffUser | null> {
  const current = await getStaff(id);
  if (!current) return null;
  const { bumpSessionVersion, ...fields } = patch;
  const next: StaffUser = {
    ...current,
    ...fields,
    sessionVersion: current.sessionVersion + (bumpSessionVersion ? 1 : 0),
    updatedAt: new Date().toISOString(),
  };
  const sql = await ready();
  if (sql) {
    await sql`
      UPDATE staff_users SET
        name = ${next.name}, phone = ${next.phone}, role = ${next.role}, status = ${next.status},
        password_hash = ${next.passwordHash}, totp_secret = ${next.totpSecret},
        totp_enabled = ${next.totpEnabled}, totp_last_step = ${next.totpLastStep},
        backup_code_hashes = ${JSON.stringify(next.backupCodeHashes)}::jsonb,
        failed_count = ${next.failedCount}, locked_until = ${next.lockedUntil},
        session_version = ${next.sessionVersion}, last_active_at = ${next.lastActiveAt},
        rules_accepted_at = ${next.rulesAcceptedAt}, updated_at = ${next.updatedAt}
      WHERE id = ${id}
    `;
    return next;
  }
  const rows = await readJson<StaffUser>(files.users);
  const idx = rows.findIndex((u) => u.id === id);
  if (idx === -1) return null;
  rows[idx] = next;
  await writeJson(files.users, rows);
  return next;
}

/* --------------------------------- Tokens --------------------------------- */

export async function saveToken(t: Omit<StaffToken, "usedAt" | "createdAt">): Promise<void> {
  const row: StaffToken = { ...t, usedAt: null, createdAt: new Date().toISOString() };
  const sql = await ready();
  if (sql) {
    // A new link replaces any older unused link of the same kind.
    await sql`
      UPDATE staff_tokens SET used_at = now()
      WHERE user_id = ${t.userId} AND kind = ${t.kind} AND used_at IS NULL
    `;
    await sql`
      INSERT INTO staff_tokens (hash, user_id, kind, expires_at)
      VALUES (${row.hash}, ${row.userId}, ${row.kind}, ${row.expiresAt})
    `;
    return;
  }
  const rows = await readJson<StaffToken>(files.tokens);
  const now = new Date().toISOString();
  for (const r of rows) if (r.userId === t.userId && r.kind === t.kind && !r.usedAt) r.usedAt = now;
  rows.push(row);
  await writeJson(files.tokens, rows);
}

/** Returns the token if it exists, is unused and not expired. Does not use it. */
export async function peekToken(hash: string, kind: TokenKind): Promise<StaffToken | null> {
  const sql = await ready();
  let row: StaffToken | null = null;
  if (sql) {
    const rows = await sql`SELECT * FROM staff_tokens WHERE hash = ${hash} AND kind = ${kind} LIMIT 1`;
    const r = rows[0] as Record<string, unknown> | undefined;
    row = r
      ? {
          hash: String(r.hash),
          userId: String(r.user_id),
          kind: r.kind as TokenKind,
          expiresAt: iso(r.expires_at)!,
          usedAt: iso(r.used_at),
          createdAt: iso(r.created_at)!,
        }
      : null;
  } else {
    row = (await readJson<StaffToken>(files.tokens)).find((t) => t.hash === hash && t.kind === kind) ?? null;
  }
  if (!row || row.usedAt || Date.parse(row.expiresAt) < Date.now()) return null;
  return row;
}

/** Marks a token used. Returns false if it was already used (links work once). */
export async function consumeToken(hash: string): Promise<boolean> {
  const sql = await ready();
  if (sql) {
    const rows = await sql`
      UPDATE staff_tokens SET used_at = now()
      WHERE hash = ${hash} AND used_at IS NULL AND expires_at > now()
      RETURNING hash
    `;
    return rows.length > 0;
  }
  const rows = await readJson<StaffToken>(files.tokens);
  const t = rows.find((r) => r.hash === hash);
  if (!t || t.usedAt || Date.parse(t.expiresAt) < Date.now()) return false;
  t.usedAt = new Date().toISOString();
  await writeJson(files.tokens, rows);
  return true;
}

/* ------------------------------ Trusted devices --------------------------- */

export async function addDevice(d: Omit<StaffDevice, "id" | "createdAt" | "lastSeenAt">): Promise<void> {
  const now = new Date().toISOString();
  const row: StaffDevice = { ...d, id: crypto.randomUUID(), createdAt: now, lastSeenAt: now };
  const sql = await ready();
  if (sql) {
    await sql`
      INSERT INTO staff_devices (id, user_id, token_hash, label, created_at, expires_at, last_seen_at)
      VALUES (${row.id}, ${row.userId}, ${row.tokenHash}, ${row.label}, ${now}, ${row.expiresAt}, ${now})
    `;
    return;
  }
  const rows = await readJson<StaffDevice>(files.devices);
  rows.push(row);
  await writeJson(files.devices, rows);
}

export async function findDevice(userId: string, tokenHash: string): Promise<StaffDevice | null> {
  const sql = await ready();
  if (sql) {
    const rows = await sql`
      SELECT * FROM staff_devices
      WHERE user_id = ${userId} AND token_hash = ${tokenHash} AND expires_at > now() LIMIT 1
    `;
    const r = rows[0] as Record<string, unknown> | undefined;
    return r
      ? {
          id: String(r.id),
          userId: String(r.user_id),
          tokenHash: String(r.token_hash),
          label: String(r.label),
          createdAt: iso(r.created_at)!,
          expiresAt: iso(r.expires_at)!,
          lastSeenAt: iso(r.last_seen_at)!,
        }
      : null;
  }
  return (
    (await readJson<StaffDevice>(files.devices)).find(
      (d) => d.userId === userId && d.tokenHash === tokenHash && Date.parse(d.expiresAt) > Date.now(),
    ) ?? null
  );
}

export async function listDevices(userId: string): Promise<StaffDevice[]> {
  const sql = await ready();
  if (sql) {
    const rows = await sql`
      SELECT * FROM staff_devices WHERE user_id = ${userId} AND expires_at > now()
      ORDER BY last_seen_at DESC
    `;
    return rows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      tokenHash: String(r.token_hash),
      label: String(r.label),
      createdAt: iso(r.created_at)!,
      expiresAt: iso(r.expires_at)!,
      lastSeenAt: iso(r.last_seen_at)!,
    }));
  }
  return (await readJson<StaffDevice>(files.devices)).filter(
    (d) => d.userId === userId && Date.parse(d.expiresAt) > Date.now(),
  );
}

/** Removes every trusted device for a person (disable / sign out all). */
export async function removeDevices(userId: string): Promise<void> {
  const sql = await ready();
  if (sql) {
    await sql`DELETE FROM staff_devices WHERE user_id = ${userId}`;
    return;
  }
  const rows = await readJson<StaffDevice>(files.devices);
  await writeJson(
    files.devices,
    rows.filter((d) => d.userId !== userId),
  );
}

/* ------------------------------- Activity log ----------------------------- */

/** Append-only: there is deliberately no function to edit or delete entries. */
export async function logActivity(e: Omit<ActivityEntry, "id" | "at">): Promise<void> {
  const row: ActivityEntry = { ...e, id: crypto.randomUUID(), at: new Date().toISOString() };
  try {
    const sql = await ready();
    if (sql) {
      await sql`
        INSERT INTO staff_activity (id, at, actor_id, actor_name, action, detail, ip, device)
        VALUES (${row.id}, ${row.at}, ${row.actorId}, ${row.actorName}, ${row.action},
                ${row.detail.slice(0, 500)}, ${row.ip.slice(0, 80)}, ${row.device.slice(0, 160)})
      `;
      return;
    }
    const rows = await readJson<ActivityEntry>(files.activity);
    rows.unshift(row);
    await writeJson(files.activity, rows);
  } catch (err) {
    // Never block a sign-in or action because the log failed; report it.
    console.error("[staff] activity log write failed", err);
  }
}

export async function listActivity(opts: {
  actorId?: string;
  action?: string;
  from?: string;
  to?: string;
  limit?: number;
}): Promise<ActivityEntry[]> {
  const limit = Math.min(Math.max(opts.limit ?? 300, 1), 1000);
  // Kept for 12 months: older entries are not shown.
  const yearAgo = new Date(Date.now() - 365 * 24 * 3600_000).toISOString();
  const from = opts.from && opts.from > yearAgo ? opts.from : yearAgo;
  const to = opts.to ?? new Date(Date.now() + 60_000).toISOString();
  const sql = await ready();
  if (sql) {
    const rows = await sql`
      SELECT * FROM staff_activity
      WHERE at >= ${from} AND at <= ${to}
        AND (${opts.actorId ?? null}::text IS NULL OR actor_id = ${opts.actorId ?? null})
        AND (${opts.action ?? null}::text IS NULL OR action = ${opts.action ?? null})
      ORDER BY at DESC LIMIT ${limit}
    `;
    return rows.map((r) => ({
      id: String(r.id),
      at: iso(r.at)!,
      actorId: (r.actor_id as string) ?? null,
      actorName: String(r.actor_name),
      action: String(r.action),
      detail: String(r.detail ?? ""),
      ip: String(r.ip ?? ""),
      device: String(r.device ?? ""),
    }));
  }
  return (await readJson<ActivityEntry>(files.activity))
    .filter(
      (e) =>
        e.at >= from &&
        e.at <= to &&
        (!opts.actorId || e.actorId === opts.actorId) &&
        (!opts.action || e.action === opts.action),
    )
    .slice(0, limit);
}

/* --------------------------------- Passkeys ------------------------------- */

function rowToPasskey(r: Record<string, unknown>): StaffPasskey {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    publicKey: String(r.public_key),
    counter: Number(r.counter ?? 0),
    transports: Array.isArray(r.transports) ? (r.transports as string[]) : [],
    label: String(r.label),
    createdAt: iso(r.created_at)!,
    lastUsedAt: iso(r.last_used_at),
  };
}

export async function addPasskey(p: Omit<StaffPasskey, "createdAt" | "lastUsedAt">): Promise<void> {
  const now = new Date().toISOString();
  const sql = await ready();
  if (sql) {
    await sql`
      INSERT INTO staff_passkeys (id, user_id, public_key, counter, transports, label, created_at)
      VALUES (${p.id}, ${p.userId}, ${p.publicKey}, ${p.counter}, ${JSON.stringify(p.transports)}::jsonb, ${p.label}, ${now})
    `;
    return;
  }
  const rows = await readJson<StaffPasskey>(files.passkeys);
  rows.push({ ...p, createdAt: now, lastUsedAt: null });
  await writeJson(files.passkeys, rows);
}

export async function getPasskey(id: string): Promise<StaffPasskey | null> {
  const sql = await ready();
  if (sql) {
    const rows = await sql`SELECT * FROM staff_passkeys WHERE id = ${id} LIMIT 1`;
    return rows[0] ? rowToPasskey(rows[0] as Record<string, unknown>) : null;
  }
  return (await readJson<StaffPasskey>(files.passkeys)).find((k) => k.id === id) ?? null;
}

export async function listPasskeys(userId: string): Promise<StaffPasskey[]> {
  const sql = await ready();
  if (sql) {
    const rows = await sql`SELECT * FROM staff_passkeys WHERE user_id = ${userId} ORDER BY created_at ASC`;
    return rows.map((r) => rowToPasskey(r as Record<string, unknown>));
  }
  return (await readJson<StaffPasskey>(files.passkeys)).filter((k) => k.userId === userId);
}

export async function touchPasskey(id: string, counter: number): Promise<void> {
  const now = new Date().toISOString();
  const sql = await ready();
  if (sql) {
    await sql`UPDATE staff_passkeys SET counter = ${counter}, last_used_at = ${now} WHERE id = ${id}`;
    return;
  }
  const rows = await readJson<StaffPasskey>(files.passkeys);
  const k = rows.find((r) => r.id === id);
  if (k) {
    k.counter = counter;
    k.lastUsedAt = now;
    await writeJson(files.passkeys, rows);
  }
}

/** Removes one passkey (if `id` given) or all of a person's passkeys. */
export async function removePasskeys(userId: string, id?: string): Promise<void> {
  const sql = await ready();
  if (sql) {
    if (id) await sql`DELETE FROM staff_passkeys WHERE user_id = ${userId} AND id = ${id}`;
    else await sql`DELETE FROM staff_passkeys WHERE user_id = ${userId}`;
    return;
  }
  const rows = await readJson<StaffPasskey>(files.passkeys);
  await writeJson(
    files.passkeys,
    rows.filter((k) => !(k.userId === userId && (!id || k.id === id))),
  );
}
