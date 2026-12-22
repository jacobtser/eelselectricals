"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** Picks who handles a job on the dispatch board. */
export function AssignSelect({
  id,
  value,
  people,
  label,
}: {
  id: string;
  value: string | null;
  people: { id: string; name: string }[];
  label: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  return (
    <div>
      <select
        aria-label={label}
        disabled={busy}
        value={value ?? ""}
        onChange={async (e) => {
          setBusy(true);
          setError(false);
          const res = await fetch("/api/admin/submissions", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id, assignTo: e.target.value || null }),
          }).catch(() => null);
          setBusy(false);
          if (res?.ok) router.refresh();
          else setError(true);
        }}
        className="w-full rounded-lg border border-white/10 bg-ink-950 px-2 py-1.5 text-xs text-white [&>option]:bg-ink-900"
      >
        <option value="">Not assigned</option>
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      {error && <p className="mt-1 text-[11px] text-red-300">Couldn&apos;t assign. Try again.</p>}
    </div>
  );
}
