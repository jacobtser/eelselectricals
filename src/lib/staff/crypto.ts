import crypto from "node:crypto";

/* ------------------------------- Passwords -------------------------------- */

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 } as const;

/** Hashes a password with scrypt and a random salt. Never store plain text. */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  const key = await new Promise<Buffer>((resolve, reject) =>
    crypto.scrypt(password.normalize("NFKC"), salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p }, (err, k) =>
      err ? reject(err) : resolve(k),
    ),
  );
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  if (!stored) {
    // Spend the same time as a real check so timing does not reveal accounts.
    await hashPassword(password);
    return false;
  }
  const [scheme, n, r, p, saltB64, keyB64] = stored.split("$");
  if (scheme !== "scrypt" || !saltB64 || !keyB64) return false;
  const expected = Buffer.from(keyB64, "base64");
  const key = await new Promise<Buffer>((resolve, reject) =>
    crypto.scrypt(
      password.normalize("NFKC"),
      Buffer.from(saltB64, "base64"),
      expected.length,
      { N: Number(n), r: Number(r), p: Number(p) },
      (err, k) => (err ? reject(err) : resolve(k)),
    ),
  );
  return key.length === expected.length && crypto.timingSafeEqual(key, expected);
}

/* A short list of the most common leaked passwords. The full check against
   known breaches (Have I Been Pwned range API) runs in passwordProblem(). */
const COMMON = new Set([
  "password1234", "123456789012", "qwertyuiop12", "passwordpassword", "iloveyou1234",
  "adminadmin123", "welcome12345", "eelselectrical", "eels12345678", "electrician123",
]);

/**
 * Returns a reason the password is not acceptable, or null when it is fine.
 * Rules: 12+ characters, not a common password, not found in known breaches.
 * The breach check sends only the first 5 characters of the SHA-1 hash, so the
 * password never leaves the server. If that service is unreachable the other
 * rules still apply.
 */
export async function passwordProblem(password: string, context: string[] = []): Promise<string | null> {
  if (password.length < 12) return "Use at least 12 characters.";
  if (password.length > 200) return "Use 200 characters or fewer.";
  const lower = password.toLowerCase();
  if (COMMON.has(lower)) return "That password is too common. Choose another.";
  if (context.some((c) => c && c.length >= 4 && lower.includes(c.toLowerCase())))
    return "Don't use your name or email in your password.";
  if (process.env.STAFF_SKIP_BREACH_CHECK === "true") return null;
  try {
    const sha1 = crypto.createHash("sha1").update(password).digest("hex").toUpperCase();
    const res = await fetch(`https://api.pwnedpasswords.com/range/${sha1.slice(0, 5)}`, {
      headers: { "Add-Padding": "true" },
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      const body = await res.text();
      const suffix = sha1.slice(5);
      const hit = body.split("\n").find((line) => line.startsWith(suffix));
      if (hit && Number(hit.split(":")[1]) > 0)
        return "That password has appeared in a data leak. Choose another.";
    }
  } catch {
    /* Breach service unreachable — keep the other rules. */
  }
  return null;
}

/* ------------------------------ Random tokens ----------------------------- */

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

/* ---------------------- Secret encryption (TOTP keys) --------------------- */

function encKey(): Buffer {
  const raw = process.env.AUTH_SECRET?.trim();
  if (!raw && process.env.NODE_ENV === "production") {
    // Never encrypt authenticator keys with a known default on the live site.
    throw new Error("AUTH_SECRET is not set");
  }
  const secret = raw || "eels-dev-secret-change-me-in-production-0123456789";
  return crypto.createHash("sha256").update(`eels-staff-enc:${secret}`).digest();
}

/** AES-256-GCM so a database leak alone does not reveal authenticator keys. */
export function encrypt(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encKey(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `v1.${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${data.toString("base64url")}`;
}

export function decrypt(blob: string): string | null {
  try {
    const [v, iv, tag, data] = blob.split(".");
    if (v !== "v1") return null;
    const decipher = crypto.createDecipheriv("aes-256-gcm", encKey(), Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/* --------------------------- Authenticator codes -------------------------- */

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(input: string): Buffer {
  const clean = input.replace(/[\s=-]/g, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = B32.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function newTotpSecret(): string {
  return base32Encode(crypto.randomBytes(20));
}

/** RFC 6238 code (SHA-1, 6 digits, 30-second steps) for a given step. */
export function totpAt(secretB32: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = crypto.createHmac("sha1", base32Decode(secretB32)).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 15;
  const bin =
    ((hmac[offset] & 0x7f) << 24) |
    (hmac[offset + 1] << 16) |
    (hmac[offset + 2] << 8) |
    hmac[offset + 3];
  return String(bin % 1_000_000).padStart(6, "0");
}

/**
 * Checks a code, allowing one step either side for phone clock drift.
 * Returns the matching step so the caller can refuse a code used twice.
 */
export function verifyTotp(secretB32: string, code: string, now = Date.now()): number | null {
  const clean = code.replace(/\D/g, "");
  if (clean.length !== 6) return null;
  const step = Math.floor(now / 30_000);
  for (const s of [step, step - 1, step + 1]) {
    const expected = totpAt(secretB32, s);
    if (crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(clean))) return s;
  }
  return null;
}

export function otpauthUrl(secretB32: string, account: string): string {
  const issuer = "EELS Team";
  return `otpauth://totp/${encodeURIComponent(`${issuer}:${account}`)}?secret=${secretB32}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

/** Ten one-time backup codes like "7KQ4-M2XP". */
export function newBackupCodes(): string[] {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 10 }, () => {
    const bytes = crypto.randomBytes(8);
    const s = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
    return `${s.slice(0, 4)}-${s.slice(4)}`;
  });
}

export function normalizeBackupCode(code: string): string {
  return code.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}
