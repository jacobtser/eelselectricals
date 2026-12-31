"use client";

import Link from "next/link";

/**
 * Shown when a team-portal screen fails to load, most often because the
 * database isn't answering. Staff get a plain message instead of a blank error.
 */
export default function AdminError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 py-16 text-center">
      <h1 className="text-2xl font-bold text-slate-900">This screen couldn&apos;t load</h1>
      <p className="mt-3 text-slate-600">
        The team database may not be answering right now. Your data is safe. Please try again in a few minutes.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-xl bg-blue-600 px-5 py-2.5 font-semibold text-white hover:bg-blue-700"
        >
          Try again
        </button>
        <Link href="/" className="rounded-xl border border-slate-300 px-5 py-2.5 font-semibold text-slate-700">
          Back to the website
        </Link>
      </div>
    </div>
  );
}
