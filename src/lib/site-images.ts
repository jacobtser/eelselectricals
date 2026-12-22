import { promises as fs } from "node:fs";
import path from "node:path";
import { getSql } from "@/lib/db";

/* -------------------------------------------------------------------------- */
/* Business pictures managed from the team portal                             */
/* Keys map to places on the public site (e.g. the header/footer logo).      */
/* Stored in Postgres on Vercel, or a JSON file locally when DATABASE_URL     */
/* is not set.                                                                */
/* -------------------------------------------------------------------------- */

export const SITE_IMAGE_KEYS = ["logo", "share"] as const;
export type SiteImageKey = (typeof SITE_IMAGE_KEYS)[number];
export type SiteImages = Record<SiteImageKey, string | null>;

export const DEFAULT_SITE_IMAGES: SiteImages = { logo: null, share: null };

export function isSiteImageKey(value: unknown): value is SiteImageKey {
  return typeof value === "string" && (SITE_IMAGE_KEYS as readonly string[]).includes(value);
}

declare global {
  var __eelsSiteImagesReady: boolean | undefined;
}

type Sql = NonNullable<Awaited<ReturnType<typeof getSql>>>;

async function ensureTable(sql: Sql) {
  if (globalThis.__eelsSiteImagesReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS site_images (
      key text PRIMARY KEY,
      url text NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now(),
      updated_by text
    )
  `;
  globalThis.__eelsSiteImagesReady = true;
}

type SiteImageRecord = { key: SiteImageKey; url: string; updatedAt: string; updatedBy: string | null };

const DATA_DIR = path.join(process.cwd(), ".data");
const FILE = path.join(DATA_DIR, "site-images.json");

async function readFileStore(): Promise<SiteImageRecord[]> {
  try {
    const raw = JSON.parse(await fs.readFile(FILE, "utf8")) as unknown;
    return Array.isArray(raw) ? (raw as SiteImageRecord[]) : [];
  } catch {
    return [];
  }
}

async function writeFileStore(rows: SiteImageRecord[]) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(rows, null, 2), "utf8");
}

function rowFromSql(r: Record<string, unknown>): SiteImageRecord {
  const key = isSiteImageKey(r.key) ? r.key : "logo";
  return {
    key,
    url: String(r.url),
    updatedAt: new Date(r.updated_at as string | Date).toISOString(),
    updatedBy: (r.updated_by as string) ?? null,
  };
}

export async function listSiteImageRecords(): Promise<SiteImageRecord[]> {
  try {
    const sql = await getSql();
    if (sql) {
      await ensureTable(sql);
      const rows = await sql`SELECT * FROM site_images`;
      return rows.map((r) => rowFromSql(r as Record<string, unknown>));
    }
    return await readFileStore();
  } catch (err) {
    console.error("[site-images] list failed", err);
    return await readFileStore().catch(() => []);
  }
}

export async function getSiteImages(): Promise<SiteImages> {
  const rows = await listSiteImageRecords();
  const out: SiteImages = { ...DEFAULT_SITE_IMAGES };
  for (const row of rows) out[row.key] = row.url;
  return out;
}

export async function setSiteImage(
  key: SiteImageKey,
  url: string,
  by: string | null,
): Promise<SiteImageRecord> {
  const record: SiteImageRecord = {
    key,
    url,
    updatedAt: new Date().toISOString(),
    updatedBy: by,
  };
  const sql = await getSql();
  if (sql) {
    await ensureTable(sql);
    await sql`
      INSERT INTO site_images (key, url, updated_at, updated_by)
      VALUES (${key}, ${url}, now(), ${by})
      ON CONFLICT (key) DO UPDATE
      SET url = EXCLUDED.url, updated_at = now(), updated_by = EXCLUDED.updated_by
    `;
    return record;
  }
  const rows = (await readFileStore()).filter((r) => r.key !== key);
  rows.push(record);
  await writeFileStore(rows);
  return record;
}

export async function deleteSiteImage(key: SiteImageKey): Promise<boolean> {
  const sql = await getSql();
  if (sql) {
    await ensureTable(sql);
    const rows = await sql`DELETE FROM site_images WHERE key = ${key} RETURNING key`;
    return rows.length > 0;
  }
  const rows = await readFileStore();
  const next = rows.filter((r) => r.key !== key);
  if (next.length === rows.length) return false;
  await writeFileStore(next);
  return true;
}
