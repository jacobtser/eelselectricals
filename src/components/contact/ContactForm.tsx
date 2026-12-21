"use client";

import { useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { site, waLink } from "@/lib/site";
import {
  areaOptions,
  contactMethodOptions,
  contactTimeOptions,
  normalizeGhanaPhone,
  propertyOptions,
  serviceOptions,
  solarInterestOptions,
  topicOptions,
} from "@/lib/contact";
import { MAX_PHOTOS, MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from "@/lib/upload-limits";
import { ArrowRightIcon, CheckIcon, CloseIcon, WhatsAppIcon } from "@/components/Icons";

export type FormReason = "quote" | "solar" | "question";

type Values = {
  name: string;
  phone: string;
  email: string;
  area: string;
  propertyType: string;
  serviceType: string;
  topic: string;
  interest: string;
  contactMethod: string;
  contactTime: string;
  message: string;
  consent: boolean;
  company: string;
};

type Done = { ref: string; open: boolean; replyPromise: string; emailed: boolean };

const empty: Values = {
  name: "",
  phone: "",
  email: "",
  area: "",
  propertyType: "",
  serviceType: "",
  topic: "",
  interest: "",
  contactMethod: "",
  contactTime: "",
  message: "",
  consent: false,
  company: "",
};

const inputBase =
  "w-full rounded-xl border border-white/10 bg-ink-900/70 px-3.5 py-3 text-base text-white placeholder:text-mist-500 transition-colors focus:border-volt-400/70 focus:bg-ink-900 focus:outline-none sm:text-sm [&>option]:bg-ink-900 [&>option]:text-white";
const labelBase = "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-mist-400";

const titles: Record<FormReason, { title: string; intro: string; submit: string }> = {
  quote: {
    title: "Get a quote",
    intro: "A few details and photos help us price it right. Phone number is all we must have.",
    submit: "Send quote request",
  },
  solar: {
    title: "Solar or EV enquiry",
    intro: `This goes to our solar & EV specialist (${site.solarEv.label}).`,
    submit: "Send to the specialist",
  },
  question: {
    title: "Question, complaint or feedback",
    intro: "Tell us what it's about and we'll get back to you.",
    submit: "Send message",
  },
};

export function ContactForm({ reason }: { reason: FormReason }) {
  const [values, setValues] = useState<Values>(empty);
  const [photos, setPhotos] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<Done | null>(null);

  const t = titles[reason];
  const waNumber = reason === "solar" ? site.solarEv.whatsapp : site.whatsapp;

  function set<K extends keyof Values>(key: K, value: Values[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: "" }));
  }

  function formatPhoneOnBlur() {
    const n = normalizeGhanaPhone(values.phone);
    if (n) set("phone", n);
  }

  /** WhatsApp message built from whatever the customer has typed so far. */
  function whatsappText() {
    const rows = [
      `Hello ${site.shortName}, ${t.title.toLowerCase()}:`,
      "",
      values.name && `Name: ${values.name}`,
      values.phone && `Phone: ${values.phone}`,
      values.area && `Area: ${values.area}`,
      values.propertyType && `Property: ${values.propertyType}`,
      values.serviceType && `Service: ${values.serviceType}`,
      values.interest && `Interested in: ${values.interest}`,
      values.topic && `Topic: ${values.topic}`,
      values.message && `\n${values.message}`,
    ].filter(Boolean);
    return rows.join("\n");
  }

  async function onPickPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!picked.length) return;
    const room = MAX_PHOTOS - photos.length;
    if (room <= 0) {
      setErrors((x) => ({ ...x, photos: `Up to ${MAX_PHOTOS} photos.` }));
      return;
    }
    const batch = picked.slice(0, room).filter((f) => f.type.startsWith("image/"));
    const tooBig = batch.find((f) => f.size > MAX_UPLOAD_BYTES);
    if (tooBig) {
      setErrors((x) => ({ ...x, photos: `"${tooBig.name}" is larger than ${MAX_UPLOAD_MB} MB.` }));
      return;
    }
    if (!batch.length) {
      setErrors((x) => ({ ...x, photos: "Please choose photos (images only)." }));
      return;
    }
    setUploading(true);
    setErrors((x) => ({ ...x, photos: "" }));
    try {
      const body = new FormData();
      batch.forEach((f) => body.append("file", f));
      const res = await fetch("/api/upload", { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        files?: { url: string }[];
      };
      if (res.ok && data.ok && data.files?.length) {
        setPhotos((p) => [...p, ...data.files!.map((f) => f.url)].slice(0, MAX_PHOTOS));
      } else {
        setErrors((x) => ({
          ...x,
          photos: data.message ?? "Couldn't upload. Try again, or send photos on WhatsApp.",
        }));
      }
    } catch {
      setErrors((x) => ({ ...x, photos: "Couldn't upload. Check your connection." }));
    } finally {
      setUploading(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    const local: Record<string, string> = {};
    if (values.name.trim().length < 2) local.name = "Please enter your name.";
    if (!normalizeGhanaPhone(values.phone))
      local.phone = "Enter a Ghana number such as 024 412 3456 or +233 24 412 3456.";
    if (values.message.trim().length < 10) local.message = "Tell us a little more (10+ characters).";
    if (reason === "question" && !values.topic) local.topic = "Please choose a topic.";
    if (!values.consent) local.consent = "Please tick the box so we can reply to you.";
    if (Object.keys(local).length) {
      setErrors(local);
      setFormError("Please check the highlighted fields.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, reason, photos }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        errors?: Record<string, string>;
        result?: Done;
      };
      if (res.ok && data.ok && data.result) {
        setDone(data.result);
      } else {
        setErrors(data.errors ?? {});
        setFormError(data.message ?? "Something went wrong. Please try again or use WhatsApp.");
      }
    } catch {
      setFormError("No connection. Your answers are still here — try again, or use WhatsApp.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="text-center sm:text-left" role="status" aria-live="polite">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30 sm:mx-0">
          <CheckIcon className="h-6 w-6" />
        </span>
        <h3 className="mt-4 font-display text-2xl font-extrabold text-white">We have your request</h3>
        <p className="mt-2 text-mist-300">Your reference number is</p>
        <p className="mt-1 font-mono text-2xl font-bold tracking-wide text-accent-300">{done.ref}</p>
        <p className="mt-4 text-mist-300">
          {done.open
            ? `A person from our team will reply ${done.replyPromise}.`
            : `We're closed right now. A person will reply ${done.replyPromise}.`}{" "}
          {done.emailed && "We've sent a copy to your email."}
        </p>
        {!done.open && (
          <p className="mt-2 text-sm text-forge-accent-300">
            Urgent? Call the emergency line:{" "}
            <a className="font-semibold underline" href={`tel:${site.emergencyPhone.tel}`}>
              {site.emergencyPhone.label}
            </a>
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3 sm:justify-start">
          <Link href={`/track?ref=${encodeURIComponent(done.ref)}`} className="btn btn-primary btn-sm">
            Track this request <ArrowRightIcon className="h-4 w-4" />
          </Link>
          <a
            href={waLink(`Hello ${site.shortName}, my reference is ${done.ref}.`, waNumber)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-wa btn-sm"
          >
            <WhatsAppIcon className="h-4 w-4" /> Follow up on WhatsApp
          </a>
        </div>
        <p className="mt-4 text-xs text-mist-500">Keep this reference — you&apos;ll need it to track your request.</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <div>
        <h3 className="font-display text-xl font-extrabold text-white">{t.title}</h3>
        <p className="mt-1 text-sm text-mist-400">{t.intro}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" error={errors.name} id={`cf-${reason}-name`}>
          <input
            id={`cf-${reason}-name`}
            className={inputBase}
            value={values.name}
            onChange={(e) => set("name", e.target.value)}
            autoComplete="name"
            aria-invalid={Boolean(errors.name)}
          />
        </Field>
        <Field label="Phone number" error={errors.phone} id={`cf-${reason}-phone`} required>
          <input
            id={`cf-${reason}-phone`}
            className={inputBase}
            type="tel"
            inputMode="tel"
            placeholder="024 412 3456"
            value={values.phone}
            onChange={(e) => set("phone", e.target.value)}
            onBlur={formatPhoneOnBlur}
            autoComplete="tel"
            aria-invalid={Boolean(errors.phone)}
          />
        </Field>
        <Field label="Email (optional)" error={errors.email} id={`cf-${reason}-email`}>
          <input
            id={`cf-${reason}-email`}
            className={inputBase}
            type="email"
            inputMode="email"
            value={values.email}
            onChange={(e) => set("email", e.target.value)}
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
          />
        </Field>

        {reason === "question" ? (
          <Select
            label="Topic"
            id={`cf-${reason}-topic`}
            value={values.topic}
            onChange={(v) => set("topic", v)}
            options={topicOptions}
            error={errors.topic}
          />
        ) : (
          <Select
            label="Area"
            id={`cf-${reason}-area`}
            value={values.area}
            onChange={(v) => set("area", v)}
            options={areaOptions}
          />
        )}

        {reason === "quote" && (
          <>
            <Select
              label="Property type"
              id={`cf-${reason}-property`}
              value={values.propertyType}
              onChange={(v) => set("propertyType", v)}
              options={propertyOptions}
            />
            <Select
              label="Service needed"
              id={`cf-${reason}-service`}
              value={values.serviceType}
              onChange={(v) => set("serviceType", v)}
              options={serviceOptions}
            />
          </>
        )}

        {reason === "solar" && (
          <Select
            label="Interested in"
            id={`cf-${reason}-interest`}
            value={values.interest}
            onChange={(v) => set("interest", v)}
            options={solarInterestOptions}
            className="sm:col-span-2"
          />
        )}

        <Field
          label={reason === "question" ? "Your message" : "Short description"}
          error={errors.message}
          id={`cf-${reason}-message`}
          className="sm:col-span-2"
        >
          <textarea
            id={`cf-${reason}-message`}
            rows={4}
            className={inputBase}
            value={values.message}
            onChange={(e) => set("message", e.target.value)}
            aria-invalid={Boolean(errors.message)}
          />
        </Field>

        {reason === "quote" && (
          <Field
            label="Photos (optional)"
            error={errors.photos}
            id={`cf-${reason}-photos`}
            className="sm:col-span-2"
          >
            <input
              id={`cf-${reason}-photos`}
              type="file"
              accept="image/*"
              multiple
              disabled={uploading || photos.length >= MAX_PHOTOS}
              onChange={onPickPhotos}
              className={clsx(
                inputBase,
                "file:mr-3 file:rounded-lg file:border-0 file:bg-volt-500/20 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-accent-200 disabled:opacity-60",
              )}
            />
            <p className="mt-1.5 text-xs text-mist-500">
              Up to {MAX_PHOTOS} photos, {MAX_UPLOAD_MB} MB each · {photos.length}/{MAX_PHOTOS}{" "}
              attached{uploading ? " · uploading…" : ""}
            </p>
            {photos.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {photos.map((url) => (
                  <li key={url} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt="Attached photo"
                      className="h-16 w-16 rounded-lg border border-white/10 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPhotos((p) => p.filter((x) => x !== url))}
                      className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-ink-900 text-mist-200 ring-1 ring-white/20"
                      aria-label="Remove photo"
                    >
                      <CloseIcon className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Field>
        )}

        {reason !== "question" && (
          <>
            <Select
              label="Best way to reach you"
              id={`cf-${reason}-method`}
              value={values.contactMethod}
              onChange={(v) => set("contactMethod", v)}
              options={contactMethodOptions}
            />
            <Select
              label="Best time"
              id={`cf-${reason}-time`}
              value={values.contactTime}
              onChange={(v) => set("contactTime", v)}
              options={contactTimeOptions}
            />
          </>
        )}
      </div>

      {/* Honeypot: hidden from people, filled in by some spam bots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Company
          <input
            tabIndex={-1}
            autoComplete="off"
            value={values.company}
            onChange={(e) => set("company", e.target.value)}
          />
        </label>
      </div>

      <div>
        <label className="flex items-start gap-3 text-sm text-mist-300">
          <input
            type="checkbox"
            checked={values.consent}
            onChange={(e) => set("consent", e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 accent-volt-500"
            aria-invalid={Boolean(errors.consent)}
          />
          <span>
            We use your details only to respond to your request.{" "}
            <Link href="/privacy" className="link-accent">
              Privacy
            </Link>
          </span>
        </label>
        {errors.consent && <p className="mt-1.5 text-xs text-red-300">{errors.consent}</p>}
      </div>

      {formError && (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300" role="alert">
          {formError}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="submit" disabled={submitting || uploading} className="btn btn-primary">
          {submitting ? "Sending…" : t.submit}
          {!submitting && <ArrowRightIcon className="h-4 w-4" />}
        </button>
        <a
          href={waLink(whatsappText(), waNumber)}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-secondary"
        >
          <WhatsAppIcon className="h-4 w-4 text-wa-accent" /> Send by WhatsApp instead
        </a>
      </div>
    </form>
  );
}

function Field({
  label,
  error,
  id,
  required,
  className,
  children,
}: {
  label: string;
  error?: string;
  id: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className={labelBase}>
        {label}
        {required && <span className="text-accent-300"> *</span>}
      </label>
      {children}
      {error && <p className="mt-1.5 text-xs text-red-300">{error}</p>}
    </div>
  );
}

function Select({
  label,
  id,
  value,
  onChange,
  options,
  error,
  className,
}: {
  label: string;
  id: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly string[];
  error?: string;
  className?: string;
}) {
  return (
    <Field label={label} error={error} id={id} className={className}>
      <select
        id={id}
        className={inputBase}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error)}
      >
        <option value="">Choose…</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </Field>
  );
}
