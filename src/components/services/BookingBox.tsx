"use client";

import { useState } from "react";
import Link from "next/link";
import { jobsFor, priceLabel } from "@/lib/services";
import { site, waLink } from "@/lib/site";
import { CheckIcon, PhoneIcon, WhatsAppIcon } from "@/components/Icons";

const input =
  "w-full rounded-xl border border-white/10 bg-ink-900/70 px-3.5 py-2.5 text-sm text-white placeholder:text-mist-500 focus:border-volt-400/70 focus:outline-none [&>option]:bg-ink-900";

function todayISO() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

/** Sticky "Book this service" box on every service page (blueprint step 2). */
export function BookingBox({ serviceId, title }: { serviceId: string; title: string }) {
  const jobs = jobsFor(serviceId);
  const [job, setJob] = useState(jobs[0]?.id ?? "");
  const [area, setArea] = useState("");
  const [date, setDate] = useState("");
  const [shown, setShown] = useState(false);
  const picked = jobs.find((j) => j.id === job);

  const params = new URLSearchParams({ category: serviceId });
  if (picked) params.set("job", picked.id);
  if (area.trim()) params.set("area", area.trim().slice(0, 80));
  if (date) params.set("date", date);

  return (
    <div className="card border-volt-400/25">
      <h2 className="font-display text-lg font-extrabold text-white">Book this service</h2>
      <div className="mt-4 space-y-3">
        <div>
          <label htmlFor="bb-job" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-mist-400">
            Type of job
          </label>
          <select id="bb-job" className={input} value={job} onChange={(e) => { setJob(e.target.value); setShown(false); }}>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
            <option value="">Something else: get a quote</option>
          </select>
        </div>
        <div>
          <label htmlFor="bb-area" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-mist-400">
            Your area or GhanaPost GPS
          </label>
          <input id="bb-area" className={input} value={area} onChange={(e) => setArea(e.target.value)} placeholder="e.g. East Legon or GA-123-4567" />
        </div>
        <div>
          <label htmlFor="bb-date" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-mist-400">
            Preferred date
          </label>
          <input id="bb-date" type="date" min={todayISO()} className={input} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <button type="button" onClick={() => setShown(true)} className="btn btn-secondary w-full">
          Get instant estimate
        </button>
        {shown && (
          <div className="rounded-xl bg-volt-500/10 p-3 text-sm" role="status">
            <p className="text-xs uppercase tracking-wide text-mist-400">Estimate</p>
            <p className="font-display text-xl font-extrabold text-white">{picked ? priceLabel(picked) : "Quote after review"}</p>
            {picked && <p className="text-xs text-mist-400">Typical time: {picked.time}. Includes: {picked.includes}.</p>}
            <p className="mt-1 text-xs text-mist-300">The final price is confirmed in your quote. You approve before any work starts.</p>
          </div>
        )}
        <Link href={`/book?${params.toString()}`} className="btn btn-primary w-full">
          Request a visit
        </Link>
        <div className="grid grid-cols-2 gap-2">
          <a href={waLink(`Hello EELS, I'd like to book: ${picked?.title ?? title}.`)} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
            <WhatsAppIcon className="h-4 w-4 text-wa-accent" /> WhatsApp
          </a>
          <a href={`tel:${site.phones[0].tel}`} className="btn btn-secondary btn-sm">
            <PhoneIcon className="h-4 w-4" /> Call
          </a>
        </div>
      </div>
      <ul className="mt-5 space-y-2 text-sm text-mist-300">
        {["No work before you approve the price", "Tested before handover", "Photos and report for every job", "Written warranty"].map((t) => (
          <li key={t} className="flex gap-2">
            <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent-300" /> {t}
          </li>
        ))}
      </ul>
    </div>
  );
}
