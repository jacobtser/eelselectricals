"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { serviceGroups, site, waLink } from "@/lib/site";
import { getFixedJob, jobsFor, priceLabel } from "@/lib/services";
import { MAX_PHOTOS, MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from "@/lib/upload-limits";
import { ArrowRightIcon, CheckIcon, MapPinIcon, MicIcon, PhoneIcon, WhatsAppIcon } from "@/components/Icons";

const input =
  "w-full rounded-xl border border-white/10 bg-ink-900/70 px-3.5 py-3 text-base text-white placeholder:text-mist-500 focus:border-volt-400/70 focus:outline-none sm:text-sm [&>option]:bg-ink-900";
const labelCls = "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-mist-400";

const SLOTS = ["8:00 – 10:00", "10:00 – 12:00", "12:00 – 14:00", "14:00 – 16:00", "16:00 – 18:00"];
const REFERRALS = ["Google search", "Facebook", "Instagram", "TikTok", "WhatsApp", "Friend or family", "Returning customer", "Saw our van or a job site", "Other"];
const CATEGORIES = [...serviceGroups.map((g) => ({ id: g.id, label: g.title })), { id: "care-plan", label: "Care plan" }, { id: "other", label: "Not sure / other" }];

type Day = { iso: string; label: string };

/** Next 7 days in Ghana time (GMT). Sunday is emergency line only. */
function nextDays(emergency: boolean): Day[] {
  const out: Day[] = [];
  const now = new Date();
  for (let i = 0; out.length < 6 && i < 10; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + i));
    if (d.getUTCDay() === 0 && !emergency) continue;
    const iso = d.toISOString().slice(0, 10);
    const label = i === 0 ? "Today" : i === 1 ? "Tomorrow" : d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", timeZone: "UTC" });
    out.push({ iso, label });
  }
  return out;
}

function outsideArea(lat: number | null, lng: number | null, gps: string): boolean {
  if (lat != null && lng != null) {
    const toRad = (d: number) => (d * Math.PI) / 180;
    const dLat = toRad(lat - 5.6037);
    const dLng = toRad(lng + 0.187);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(5.6037)) * Math.cos(toRad(lat)) * Math.sin(dLng / 2) ** 2;
    return 6371 * 2 * Math.asin(Math.sqrt(a)) > 70;
  }
  const code = gps.trim().toUpperCase();
  return /^[A-Z]{2}-?\d/.test(code) && !code.startsWith("G");
}

type Result = { ref: string; tracker: string | null };

/**
 * Three-step booking (Services blueprint step 3): what you need, show us,
 * pick a time. Works on any phone; the same details can go by WhatsApp.
 */
export function QuickBook({
  initialCategory,
  initialJob,
  initialArea = "",
  initialDate = "",
  initialService = "",
  initialDetails = "",
}: {
  initialCategory?: string;
  initialJob?: string;
  initialArea?: string;
  initialDate?: string;
  initialService?: string;
  initialDetails?: string;
}) {
  const fixed = getFixedJob(initialJob);
  const [step, setStep] = useState(0);
  const [category, setCategory] = useState(fixed?.service ?? (CATEGORIES.some((c) => c.id === initialCategory) ? initialCategory! : "home-electrical"));
  const [jobId, setJobId] = useState(fixed?.id ?? (initialService || initialDetails ? "" : jobsFor(category)[0]?.id ?? ""));
  const [details, setDetails] = useState(initialDetails);
  const [photos, setPhotos] = useState<string[]>([]);
  const [voice, setVoice] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [gps, setGps] = useState("");
  const [city, setCity] = useState(initialArea);
  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);
  const [date, setDate] = useState(initialDate);
  const [slot, setSlot] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [referral, setReferral] = useState("");
  const [consent, setConsent] = useState(false);
  const [company, setCompany] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const top = useRef<HTMLDivElement>(null);

  const emergency = category === "emergency";
  const jobs = jobsFor(category);
  const job = getFixedJob(jobId);
  const serviceTitle = job?.title || initialService || serviceGroups.find((g) => g.id === category)?.title || "Electrical work";

  // Day chips only show on step 3, after the page is interactive, so the
  // server and browser never render different dates.
  const days = useMemo(() => nextDays(emergency), [emergency]);
  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
    recorder.current?.stream.getTracks().forEach((t) => t.stop());
  }, []);

  function go(next: number) {
    setError("");
    if (next > step && step === 1 && details.trim().length < 10 && !voice) {
      setError("Tell us a little more (10+ characters), or record a voice note.");
      return;
    }
    setStep(next);
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function upload(file: Blob, kind: "photo" | "voice", filename: string): Promise<string | null> {
    const body = new FormData();
    body.append("file", file, filename);
    if (kind === "voice") body.append("kind", "voice");
    const res = await fetch("/api/upload", { method: "POST", body }).catch(() => null);
    const data = (await res?.json().catch(() => ({}))) as { ok?: boolean; files?: { url: string }[]; message?: string } | undefined;
    if (data?.ok && data.files?.[0]) return data.files[0].url;
    setError(data?.message ?? "Upload failed. You can send it on WhatsApp instead.");
    return null;
  }

  async function onPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, MAX_PHOTOS - photos.length);
    e.target.value = "";
    setError("");
    setUploading(true);
    for (const f of files) {
      if (f.size > MAX_UPLOAD_BYTES) {
        setError(`"${f.name}" is larger than ${MAX_UPLOAD_MB} MB.`);
        continue;
      }
      const url = await upload(f, "photo", f.name);
      if (url) setPhotos((p) => [...p, url].slice(0, MAX_PHOTOS));
    }
    setUploading(false);
  }

  async function toggleRecording() {
    setError("");
    if (recording) {
      recorder.current?.stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Voice notes don't work in this browser. Type the details, or send a voice note on WhatsApp.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ["audio/webm", "audio/mp4", "audio/ogg"].find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size) chunks.push(ev.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timer.current) clearInterval(timer.current);
        setRecording(false);
        const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
        setUploading(true);
        const url = await upload(blob, "voice", rec.mimeType.includes("mp4") ? "voice.m4a" : "voice.webm");
        setUploading(false);
        if (url) setVoice(url);
      };
      recorder.current = rec;
      rec.start();
      const startedAt = Date.now();
      setRecording(true);
      setSeconds(0);
      timer.current = setInterval(() => {
        setSeconds((s) => s + 1);
        // Two-minute limit.
        if (Date.now() - startedAt >= 120_000 && rec.state === "recording") rec.stop();
      }, 1000);
    } catch {
      setError("We couldn't use the microphone. Allow it in your browser, or type the details instead.");
    }
  }

  function locate() {
    if (!navigator.geolocation) return setError("Location isn't available on this device. Type your area instead.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude);
        setLng(pos.coords.longitude);
        setLocating(false);
      },
      () => {
        setLocating(false);
        setError("We couldn't get your location. Type your area or GhanaPost GPS code instead.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!city.trim() && !gps.trim() && lat == null) return setError("Tell us where: your area, GhanaPost GPS code or your location.");
    if (name.trim().length < 2) return setError("Please enter your name.");
    if (phone.replace(/\D/g, "").length < 9) return setError("Please enter your phone or WhatsApp number.");
    if (!referral) return setError("Please tell us how you heard about us.");
    if (!consent) return setError("Please accept so we can contact you about this request.");
    setSending(true);
    const soon = days.some((d) => d.iso === date);
    try {
      const res = await fetch("/api/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: date ? "appointment" : "quote",
          name,
          phone,
          email,
          serviceCategory: category,
          jobId: job?.id ?? "",
          service: job ? "" : initialService || "",
          address: address,
          city,
          gpsAddress: gps || undefined,
          landmark,
          latitude: lat,
          longitude: lng,
          preferredDate: date,
          preferredTime: slot,
          urgency: emergency ? "emergency" : soon ? "this-week" : "flexible",
          details: details.trim() || `Voice note about: ${serviceTitle}`,
          photos,
          voiceNote: voice ?? "",
          referral,
          consent,
          company,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; result?: Result };
      if (res.ok && data.ok && data.result) {
        setResult(data.result);
        top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      } else setError(data.message ?? "Please check the details and try again.");
    } catch {
      setError("No connection. Please try again, or send it on WhatsApp.");
    } finally {
      setSending(false);
    }
  }

  const waSummary = waLink(
    `Hello EELS, I'd like to book: ${serviceTitle}.${details ? `\n${details}` : ""}${city ? `\nArea: ${city}` : ""}${gps ? `\nGhanaPost GPS: ${gps}` : ""}${date ? `\nWhen: ${date} ${slot}` : ""}`,
  );

  if (result) {
    return (
      <div ref={top} className="rounded-2xl border border-volt-400/30 bg-gradient-to-b from-volt-500/10 to-transparent p-6 sm:p-8" role="status">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-volt-400 text-on-accent">
          <CheckIcon className="h-6 w-6" strokeWidth={2.4} />
        </span>
        <h2 className="mt-4 font-display text-2xl font-extrabold text-white">Request received (not yet booked)</h2>
        <p className="mt-2 text-sm text-mist-300">
          A person reviews it and contacts you to confirm the price and time. It changes to &ldquo;Visit scheduled&rdquo; once we confirm.
        </p>
        <div className="mt-5 rounded-xl border border-white/10 bg-ink-900/60 p-4">
          <p className="text-xs uppercase tracking-wide text-mist-400">Your reference</p>
          <p className="mt-1 font-mono text-xl font-bold text-accent-300">{result.ref}</p>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          {result.tracker && (
            <Link href={result.tracker} className="btn btn-primary btn-sm">
              Open my job tracker <ArrowRightIcon className="h-4 w-4" />
            </Link>
          )}
          <a href={waLink(`Hello EELS, I just sent a request. My reference is ${result.ref}.`)} target="_blank" rel="noopener noreferrer" className="btn btn-wa btn-sm">
            <WhatsAppIcon className="h-4 w-4" /> Message us on WhatsApp
          </a>
        </div>
        {result.tracker && <p className="mt-3 text-xs text-mist-400">Bookmark your tracker: it shows photos, your quote and test results as the job moves.</p>}
      </div>
    );
  }

  const stepNames = ["What do you need?", "Show us", "Pick a time"];

  return (
    <div ref={top} className="scroll-mt-24">
      <ol className="grid grid-cols-3 gap-2" aria-label="Booking steps">
        {stepNames.map((s, i) => (
          <li key={s}>
            <button
              type="button"
              onClick={() => i < step && go(i)}
              disabled={i > step}
              aria-current={i === step ? "step" : undefined}
              className={clsx(
                "w-full rounded-xl px-3 py-2.5 text-left text-xs font-bold ring-1 sm:text-sm",
                i === step ? "bg-volt-500/15 text-accent-200 ring-volt-400/40" : i < step ? "bg-emerald-500/10 text-emerald-300 ring-emerald-400/25" : "bg-white/5 text-mist-500 ring-white/10",
              )}
            >
              <span className="block text-[10px] font-semibold uppercase tracking-wide opacity-70">Step {i + 1}</span>
              {s}
            </button>
          </li>
        ))}
      </ol>

      <form onSubmit={send} noValidate className="mt-6">
        {step === 0 && (
          <div className="space-y-5">
            <div>
              <label htmlFor="qb-cat" className={labelCls}>Service</label>
              <select
                id="qb-cat"
                className={input}
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setJobId(jobsFor(e.target.value)[0]?.id ?? "");
                }}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>
            {emergency && (
              <div className="rounded-2xl border border-red-400/40 bg-red-500/10 p-4 text-sm text-red-100">
                <p className="font-bold">Fire, smoke or someone hurt? Call 112 first.</p>
                <p className="mt-1">For anything dangerous, calling is fastest. Keep away from the fault and from water.</p>
                <a href={`tel:${site.emergencyPhone.tel}`} className="btn btn-primary btn-sm mt-3">
                  <PhoneIcon className="h-4 w-4" /> Call {site.emergencyPhone.label}
                </a>
              </div>
            )}
            <fieldset>
              <legend className={labelCls}>Pick a job</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {[...jobs.map((j) => ({ id: j.id, title: j.title, price: priceLabel(j), hint: `${j.includes} · ${j.time}` })), { id: "", title: initialService || "Something else", price: "Quote", hint: "Describe it on the next step" }].map((j) => (
                  <button
                    key={j.id || "other"}
                    type="button"
                    onClick={() => setJobId(j.id)}
                    aria-pressed={jobId === j.id}
                    className={clsx(
                      "flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors",
                      jobId === j.id ? "border-volt-400/70 bg-volt-500/10" : "border-white/10 bg-ink-900/60 hover:border-white/25",
                    )}
                  >
                    <span>
                      <span className="block text-sm font-semibold text-white">{j.title}</span>
                      <span className="text-xs text-mist-400">{j.hint}</span>
                    </span>
                    <span className="shrink-0 text-xs font-semibold text-accent-300">{j.price}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <button type="button" onClick={() => go(1)} className="btn btn-primary w-full sm:w-auto">
              Continue <ArrowRightIcon className="h-4 w-4" />
            </button>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <div>
              <label htmlFor="qb-details" className={labelCls}>Tell us in your own words</label>
              <textarea
                id="qb-details"
                rows={4}
                className={clsx(input, "resize-y")}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="My breaker keeps tripping when I switch on the AC…"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={toggleRecording}
                disabled={uploading}
                className={clsx("btn btn-sm", recording ? "bg-red-500 text-white" : "btn-secondary")}
                aria-pressed={recording}
              >
                <MicIcon className="h-4 w-4" />
                {recording ? `Stop (${seconds}s)` : voice ? "Record again" : "Voice note"}
              </button>
              {voice && !recording && (
                <span className="flex items-center gap-2">
                  <audio controls src={voice} className="h-9 max-w-[220px]" />
                  <button type="button" onClick={() => setVoice(null)} className="text-xs text-mist-400 hover:text-red-300">Remove</button>
                </span>
              )}
              <span className="text-xs text-mist-500">Up to 2 minutes.</span>
            </div>
            <div>
              <label htmlFor="qb-photos" className={labelCls}>Add photos (board, wall, meter)</label>
              <label className="flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-white/20 p-4 text-sm text-mist-300 hover:border-volt-400/60">
                {uploading ? "Uploading…" : `+ Add photos (${photos.length}/${MAX_PHOTOS})`}
                <input id="qb-photos" type="file" accept="image/*" multiple className="sr-only" disabled={uploading || photos.length >= MAX_PHOTOS} onChange={onPhotos} />
              </label>
              {photos.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {photos.map((url) => (
                    <li key={url} className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt="Your photo" className="h-20 w-20 rounded-lg object-cover" />
                      <button type="button" aria-label="Remove photo" onClick={() => setPhotos((p) => p.filter((x) => x !== url))} className="absolute -right-2 -top-2 grid h-5 w-5 place-items-center rounded-full bg-ink-950 text-xs text-mist-300 ring-1 ring-white/20">×</button>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-2 text-xs text-mist-500">Photos help us quote faster and bring the right parts.</p>
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={() => go(0)} className="btn btn-secondary">Back</button>
              <button type="button" onClick={() => go(2)} disabled={uploading || recording} className="btn btn-primary disabled:opacity-60">
                Continue <ArrowRightIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <fieldset className="space-y-3">
              <legend className={labelCls}>Where?</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <input aria-label="GhanaPost GPS code" className={input} value={gps} onChange={(e) => setGps(e.target.value.toUpperCase())} placeholder="GhanaPost GPS e.g. GA-123-4567" autoCapitalize="characters" />
                <button type="button" onClick={locate} disabled={locating} className="btn btn-secondary">
                  <MapPinIcon className="h-4 w-4" /> {locating ? "Finding you…" : lat != null ? "Location added ✓" : "Use my location"}
                </button>
                <input aria-label="Area or town" className={input} value={city} onChange={(e) => setCity(e.target.value)} placeholder="Area or town, e.g. East Legon" autoComplete="address-level2" />
                <input aria-label="Street or house" className={input} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street or house (optional)" autoComplete="street-address" />
                <input aria-label="Landmark or gate" className={clsx(input, "sm:col-span-2")} value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="Landmark or gate, e.g. blue gate opposite the chemical shop" />
              </div>
              {outsideArea(lat, lng, gps) && (
                <p className="text-xs text-amber-300">
                  This looks outside our usual area ({site.serviceArea}). Send it anyway; we&apos;ll tell you honestly whether we can come and any travel cost.
                </p>
              )}
            </fieldset>

            <fieldset>
              <legend className={labelCls}>When?</legend>
              <div className="flex flex-wrap gap-2">
                {days.map((d) => (
                  <button key={d.iso} type="button" aria-pressed={date === d.iso} onClick={() => setDate(date === d.iso ? "" : d.iso)} className={clsx("rounded-xl px-3.5 py-2.5 text-sm font-semibold ring-1", date === d.iso ? "bg-volt-500 text-on-accent ring-volt-400" : "bg-white/5 text-white ring-white/10 hover:ring-volt-400/50")}>
                    {d.label}
                  </button>
                ))}
              </div>
              {date && (
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {SLOTS.map((s) => (
                    <button key={s} type="button" aria-pressed={slot === s} onClick={() => setSlot(slot === s ? "" : s)} className={clsx("rounded-xl px-3 py-2.5 text-sm ring-1", slot === s ? "bg-volt-500/20 text-accent-200 ring-volt-400/50" : "bg-white/5 text-mist-200 ring-white/10")}>
                      {s}
                    </button>
                  ))}
                </div>
              )}
              <p className="mt-2 text-xs text-mist-500">No day picked? We&apos;ll call to agree one. Sunday is emergency line only.</p>
            </fieldset>

            <fieldset className="grid gap-3 sm:grid-cols-2">
              <legend className={clsx(labelCls, "sm:col-span-2")}>Your details</legend>
              <input aria-label="Your name" className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" />
              <input aria-label="Phone or WhatsApp" className={input} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone / WhatsApp e.g. 024 123 4567" inputMode="tel" autoComplete="tel" />
              <input aria-label="Email (optional)" type="email" className={input} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email (optional)" autoComplete="email" />
              <select aria-label="How did you hear about us?" className={input} value={referral} onChange={(e) => setReferral(e.target.value)}>
                <option value="">How did you hear about us?</option>
                {REFERRALS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </fieldset>
            <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={company} onChange={(e) => setCompany(e.target.value)} />

            <div className="rounded-2xl border border-volt-400/25 bg-volt-500/5 p-4">
              <p className="text-xs uppercase tracking-wide text-mist-400">Estimate · {serviceTitle}</p>
              <p className="font-display text-2xl font-extrabold text-white">{job ? priceLabel(job) : "Quote after review"}</p>
              <p className="mt-1 text-xs text-mist-300">Final price is confirmed in your quote. You approve before any work starts.</p>
            </div>

            <label className="flex items-start gap-3 text-sm text-mist-300">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-volt-500" />
              I agree to be contacted about this request by phone, WhatsApp or email.
            </label>

            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={() => go(1)} className="btn btn-secondary">Back</button>
              <button type="submit" disabled={sending} className="btn btn-primary disabled:opacity-60">
                {sending ? "Sending…" : "Send request"} {!sending && <ArrowRightIcon className="h-4 w-4" />}
              </button>
              <a href={waSummary} target="_blank" rel="noopener noreferrer" className="btn btn-wa">
                <WhatsAppIcon className="h-4 w-4" /> Send by WhatsApp instead
              </a>
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </p>
        )}
      </form>
    </div>
  );
}
