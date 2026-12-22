"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRightIcon, CheckIcon } from "@/components/Icons";

/* Shared look for every team-portal form. Inputs are 16 px on phones so the
   browser does not zoom in while typing. */
export const field =
  "w-full rounded-xl border border-white/10 bg-ink-900/70 px-4 py-3.5 text-base text-white placeholder:text-mist-500 transition-colors focus:border-volt-400/70 focus:outline-none";
export const labelCls = "mb-1.5 block text-sm font-semibold text-mist-300";
const button =
  "inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-volt-300 to-volt-500 px-6 py-4 text-base font-bold text-on-accent transition-transform hover:-translate-y-0.5 disabled:opacity-60 disabled:hover:translate-y-0";

/** Full navigation after sign-in steps, so the new session cookie applies everywhere. */
function go(router: ReturnType<typeof useRouter>, href: string) {
  router.replace(href);
  router.refresh();
}

async function post(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: res.ok && data.ok === true, status: res.status, data };
}

function ErrorBox({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
      {message}
    </p>
  );
}

function Spinner() {
  return (
    <span
      aria-hidden
      className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent"
    />
  );
}

function SubmitButton({ loading, children }: { loading: boolean; children: React.ReactNode }) {
  return (
    <button type="submit" disabled={loading} className={button}>
      {loading ? <Spinner /> : null}
      {children}
    </button>
  );
}

function PasswordInput({
  id,
  value,
  onChange,
  autoComplete,
  autoFocus,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  autoFocus?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? "text" : "password"}
        className={`${field} pr-20`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        required
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-3 py-2 text-sm font-semibold text-accent-300 hover:bg-white/5"
        aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show}
      >
        {show ? "Hide" : "Show"}
      </button>
    </div>
  );
}

/* Only phones and tablets may be trusted for 30 days (blueprint step 2). */
const subscribeNoop = () => () => {};
function useIsPhone() {
  return useSyncExternalStore(
    subscribeNoop,
    () => /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent),
    () => false,
  );
}

/* ---------------------------------- Login --------------------------------- */

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [trust, setTrust] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const isPhone = useIsPhone();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const r = await post("/api/admin/login", { email, password, trust: isPhone && trust });
      if (!r.ok) {
        setError(String(r.data.message ?? "Sign-in failed. Please try again."));
        return;
      }
      go(router, String(r.data.next ?? "/admin"));
    } catch {
      setError("No connection. Check your data or Wi-Fi and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div>
        <label htmlFor="email" className={labelCls}>
          Username or work email
        </label>
        {/* Plain text, not type="email": the admin signs in with the
            ADMIN_USERNAME from the hosting settings, which may not be an email. */}
        <input
          id="email"
          type="text"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          className={field}
          placeholder="username or name@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="username"
          autoFocus
          required
        />
      </div>
      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <label htmlFor="password" className="text-sm font-semibold text-mist-300">
            Password
          </label>
          <Link href="/admin/forgot" className="text-sm font-semibold text-accent-300 hover:underline">
            Forgot password?
          </Link>
        </div>
        <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="current-password" />
      </div>
      {isPhone && (
        <label className="flex items-center gap-3 text-sm text-mist-300">
          <input
            type="checkbox"
            checked={trust}
            onChange={(e) => setTrust(e.target.checked)}
            className="h-5 w-5 accent-volt-500"
          />
          Trust this device for 30 days
        </label>
      )}
      <ErrorBox message={error} />
      <SubmitButton loading={loading}>
        {loading ? "Signing in…" : "Sign in"}
      </SubmitButton>
    </form>
  );
}

/* ------------------------------ Second step ------------------------------- */

export function VerifyForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [backup, setBackup] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  async function submit(value: string) {
    setLoading(true);
    setError("");
    try {
      const r = await post("/api/staff/verify", { code: value });
      if (!r.ok) {
        setError(String(r.data.message ?? "That code didn't work."));
        if (r.status === 401 && String(r.data.message).includes("timed out")) {
          window.setTimeout(() => go(router, "/admin/login"), 1500);
        }
        return;
      }
      go(router, String(r.data.next ?? "/admin"));
    } catch {
      setError("No connection. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit(code);
      }}
      className="space-y-5"
    >
      <div>
        <label htmlFor="code" className={labelCls}>
          {backup ? "Backup code" : "6-digit code from your authenticator app"}
        </label>
        <input
          ref={inputRef}
          id="code"
          className={`${field} text-center font-mono text-2xl tracking-[0.4em]`}
          inputMode={backup ? "text" : "numeric"}
          autoComplete="one-time-code"
          maxLength={backup ? 12 : 6}
          placeholder={backup ? "XXXX-XXXX" : "000000"}
          value={code}
          onChange={(e) => {
            const v = backup ? e.target.value.toUpperCase() : e.target.value.replace(/\D/g, "");
            setCode(v);
            // Submit as soon as six digits are in, so field staff can just type.
            if (!backup && v.length === 6 && !loading) void submit(v);
          }}
          autoFocus
          required
        />
        {!backup && <p className="mt-2 text-xs text-mist-500">The code changes every 30 seconds.</p>}
      </div>
      <ErrorBox message={error} />
      <SubmitButton loading={loading}>{loading ? "Checking…" : "Verify"}</SubmitButton>
      <button
        type="button"
        onClick={() => {
          setBackup((v) => !v);
          setCode("");
          setError("");
          window.setTimeout(() => inputRef.current?.focus(), 0);
        }}
        className="block w-full text-center text-sm font-semibold text-accent-300 hover:underline"
      >
        {backup ? "Use my authenticator app instead" : "Use a backup code"}
      </button>
    </form>
  );
}

/* --------------------------- Turn on second step -------------------------- */

export function EnrollForm({ secret, url, account }: { secret: string; url: string; account: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [next, setNext] = useState("/admin");
  const [saved, setSaved] = useState(false);
  const grouped = secret.match(/.{1,4}/g)?.join(" ") ?? secret;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const r = await post("/api/staff/enroll", { code });
      if (!r.ok) {
        setError(String(r.data.message ?? "That code didn't match."));
        return;
      }
      setCodes(r.data.backupCodes as string[]);
      setNext(String(r.data.next ?? "/admin"));
    } catch {
      setError("No connection. Try again.");
    } finally {
      setLoading(false);
    }
  }

  if (codes) {
    return (
      <div className="space-y-5">
        <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
          <CheckIcon className="mr-1 inline h-4 w-4" /> Second step is on.
        </div>
        <div>
          <h2 className="font-bold text-white">Save your backup codes</h2>
          <p className="mt-1 text-sm text-mist-400">
            If you lose your phone, each code lets you in once. Keep them somewhere safe, not on this phone.
            They are shown only now.
          </p>
          <ol className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-ink-950/60 p-4 font-mono text-base text-white">
            {codes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ol>
          <button
            type="button"
            onClick={() => void navigator.clipboard?.writeText(codes.join("\n"))}
            className="mt-3 text-sm font-semibold text-accent-300 hover:underline"
          >
            Copy codes
          </button>
        </div>
        <label className="flex items-center gap-3 text-sm text-mist-300">
          <input
            type="checkbox"
            checked={saved}
            onChange={(e) => setSaved(e.target.checked)}
            className="h-5 w-5 accent-volt-500"
          />
          I have saved my backup codes
        </label>
        <p className="text-sm text-mist-400">
          Tip: on your phone, open <strong className="text-mist-200">My account</strong> and add fingerprint
          sign-in, so next time you just touch the sensor.
        </p>
        <button
          type="button"
          disabled={!saved}
          onClick={() => go(router, `${next}${next.includes("?") ? "&" : "?"}welcome=1`)}
          className={button}
        >
          Continue <ArrowRightIcon className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <ol className="space-y-4 text-sm text-mist-300">
        <li>
          <strong className="text-white">1.</strong> Install an authenticator app on your phone, such as Google
          Authenticator or Microsoft Authenticator.
        </li>
        <li>
          <strong className="text-white">2.</strong> On this phone,{" "}
          <a href={url} className="font-semibold text-accent-300 underline">
            tap here to add EELS to the app
          </a>
          . On a laptop, open the app, choose “Enter a setup key” and type:
          <span className="mt-2 block select-all break-all rounded-lg border border-white/10 bg-ink-950/60 px-3 py-2 font-mono text-base tracking-wider text-white">
            {grouped}
          </span>
          <span className="mt-1 block text-xs text-mist-500">Account: {account} · Time-based</span>
        </li>
        <li>
          <strong className="text-white">3.</strong> Type the 6-digit code the app shows.
        </li>
      </ol>
      <div>
        <label htmlFor="enroll-code" className={labelCls}>
          6-digit code
        </label>
        <input
          id="enroll-code"
          className={`${field} text-center font-mono text-2xl tracking-[0.4em]`}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="000000"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          required
        />
      </div>
      <ErrorBox message={error} />
      <SubmitButton loading={loading}>{loading ? "Checking…" : "Turn on second step"}</SubmitButton>
    </form>
  );
}

/* ------------------------------- First Owner ------------------------------ */

export function SetupForm() {
  const router = useRouter();
  const [v, setV] = useState({ name: "", email: "", phone: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setV((x) => ({ ...x, [k]: e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const r = await post("/api/staff/setup", v);
      if (!r.ok) {
        setError(String(r.data.message ?? "Couldn't create the account."));
        return;
      }
      go(router, String(r.data.next));
    } catch {
      setError("No connection. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div>
        <label htmlFor="s-name" className={labelCls}>Your full name</label>
        <input id="s-name" className={field} value={v.name} onChange={set("name")} autoComplete="name" required />
      </div>
      <div>
        <label htmlFor="s-email" className={labelCls}>Work email</label>
        <input id="s-email" type="email" inputMode="email" className={field} value={v.email} onChange={set("email")} autoComplete="email" required />
      </div>
      <div>
        <label htmlFor="s-phone" className={labelCls}>Phone (for alerts)</label>
        <input id="s-phone" type="tel" inputMode="tel" className={field} value={v.phone} onChange={set("phone")} autoComplete="tel" />
      </div>
      <div>
        <label htmlFor="s-pass" className={labelCls}>New password (12 or more characters)</label>
        <PasswordInput
          id="s-pass"
          value={v.password}
          onChange={(p) => setV((x) => ({ ...x, password: p }))}
          autoComplete="new-password"
        />
      </div>
      <ErrorBox message={error} />
      <SubmitButton loading={loading}>Create Owner account</SubmitButton>
    </form>
  );
}

/* ----------------------------- Forgot password ---------------------------- */

export function ForgotForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const r = await post("/api/staff/forgot", { email });
      setSent(String(r.data.message ?? "If that email belongs to a team account, a reset link is on its way."));
    } catch {
      setSent("No connection. Try again.");
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="space-y-4" role="status">
        <p className="rounded-xl border border-white/10 bg-ink-950/60 p-4 text-mist-200">{sent}</p>
        <p className="text-sm text-mist-400">
          After the new password, you confirm with your second step. No email? Ask your manager to send you
          a reset link.
        </p>
        <Link href="/admin/login" className="text-sm font-semibold text-accent-300 hover:underline">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div>
        <label htmlFor="f-email" className={labelCls}>Work email</label>
        <input
          id="f-email"
          type="email"
          inputMode="email"
          className={field}
          placeholder="name@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="username"
          autoFocus
          required
        />
      </div>
      <SubmitButton loading={loading}>Send reset link</SubmitButton>
      <p className="text-sm text-mist-500">The link works once and expires in 15 minutes.</p>
      <Link href="/admin/login" className="block text-sm font-semibold text-accent-300 hover:underline">
        Back to sign in
      </Link>
    </form>
  );
}

/* ------------------------ New password (reset / invite) ------------------- */

export function NewPasswordForm({ token, mode }: { token: string; mode: "reset" | "invite" }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [rules, setRules] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Don't keep the secret link in the browser history.
  useEffect(() => {
    window.history.replaceState(null, "", mode === "invite" ? "/admin/invite" : "/admin/reset");
  }, [mode]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setError("The two passwords don't match.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const r = await post(mode === "invite" ? "/api/staff/invite" : "/api/staff/reset", {
        token,
        password,
        acceptRules: rules,
      });
      if (!r.ok) {
        setError(String(r.data.message ?? "Couldn't save the password."));
        return;
      }
      go(router, String(r.data.next));
    } catch {
      setError("No connection. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div>
        <label htmlFor="np-pass" className={labelCls}>New password (12 or more characters)</label>
        <PasswordInput id="np-pass" value={password} onChange={setPassword} autoComplete="new-password" autoFocus />
      </div>
      <div>
        <label htmlFor="np-confirm" className={labelCls}>Type it again</label>
        <PasswordInput id="np-confirm" value={confirm} onChange={setConfirm} autoComplete="new-password" />
      </div>
      {mode === "invite" && (
        <div className="rounded-xl border border-white/10 bg-ink-950/60 p-4 text-sm text-mist-300">
          <p className="font-semibold text-white">Staff rules</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Use only your own account.</li>
            <li>Never share your login or codes with anyone.</li>
            <li>Report a lost or stolen phone to your manager straight away.</li>
          </ul>
          <label className="mt-3 flex items-center gap-3">
            <input
              type="checkbox"
              checked={rules}
              onChange={(e) => setRules(e.target.checked)}
              className="h-5 w-5 accent-volt-500"
            />
            I accept the staff rules
          </label>
        </div>
      )}
      <ErrorBox message={error} />
      <SubmitButton loading={loading}>{mode === "invite" ? "Set password and continue" : "Save new password"}</SubmitButton>
    </form>
  );
}

/* --------------------- Password again (sensitive actions) ----------------- */

export function RecheckForm({ next }: { next: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const r = await post("/api/staff/recheck", { password });
      if (!r.ok) {
        setError(String(r.data.message ?? "That password is not right."));
        return;
      }
      go(router, next);
    } catch {
      setError("No connection. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div>
        <label htmlFor="rc-pass" className={labelCls}>Your password</label>
        <PasswordInput id="rc-pass" value={password} onChange={setPassword} autoComplete="current-password" autoFocus />
      </div>
      <ErrorBox message={error} />
      <SubmitButton loading={loading}>Confirm</SubmitButton>
    </form>
  );
}
