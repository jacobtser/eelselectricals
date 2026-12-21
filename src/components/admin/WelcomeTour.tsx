"use client";

import { useState } from "react";
import { roleLabels, type Role } from "@/lib/staff/roles";

const screens: Record<string, [string, string][]> = {
  technician: [
    ["Your jobs for today", "Jobs given to you appear here in order. Tap Navigate to get directions or Call to ring the customer."],
    ["Update as you go", "Mark a job In progress when you start and Done when it's tested and handed over."],
    ["Stay safe", "Use only your own login. If your phone is lost, tell your manager at once."],
  ],
  default: [
    ["Your home screen", "You see only the tools your role needs. The tabs at the top take you between them."],
    ["Everything is recorded", "Each change is saved with your name and the time, so questions are easy to answer."],
    ["Keep it safe", "Never share your login or codes. If your phone is lost, tell your manager at once."],
  ],
};

/** Three short screens shown after someone's first sign-in (blueprint step 7). */
export function WelcomeTour({ role, name }: { role: Role; name: string }) {
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(true);
  const steps = screens[role] ?? screens.default;
  if (!open) return null;
  const [title, text] = steps[i];
  return (
    <div className="mt-6 rounded-2xl border border-volt-400/30 bg-volt-500/10 p-5" role="dialog" aria-label="Welcome tour">
      <p className="text-xs font-semibold uppercase tracking-wider text-accent-300">
        Welcome, {name.split(" ")[0]} · {roleLabels[role]} · {i + 1} of {steps.length}
      </p>
      <h2 className="mt-2 font-display text-lg font-bold text-white">{title}</h2>
      <p className="mt-1 text-sm text-mist-300">{text}</p>
      <div className="mt-4 flex gap-2">
        {i < steps.length - 1 ? (
          <button type="button" onClick={() => setI(i + 1)} className="rounded-lg bg-volt-500 px-4 py-2 text-sm font-bold text-on-accent">
            Next
          </button>
        ) : (
          <button type="button" onClick={() => setOpen(false)} className="rounded-lg bg-volt-500 px-4 py-2 text-sm font-bold text-on-accent">
            Got it
          </button>
        )}
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-sm text-mist-300">
          Skip
        </button>
      </div>
    </div>
  );
}
