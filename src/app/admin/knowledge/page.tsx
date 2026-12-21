import type { Metadata } from "next";
import { AdminBar } from "@/components/admin/AdminBar";
import { KnowledgeManager } from "@/components/KnowledgeManager";
import { requirePermission } from "@/lib/auth";
import { isPersistent, listKnowledgeEntries, listKnowledgeGaps } from "@/lib/db";
import { builtInKnowledge } from "@/lib/knowledge";

export const metadata: Metadata = {
  title: "Assistant knowledge",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminKnowledgePage() {
  const session = await requirePermission("settings", "view");
  const [entries, gaps, persistent] = await Promise.all([
    listKnowledgeEntries(),
    listKnowledgeGaps("open"),
    isPersistent(),
  ]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <AdminBar session={session} current="/admin/knowledge" />

      <div className="mt-8">
        <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
          Assistant knowledge
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-mist-400">
          The assistant answers from the catalogue, the built-in business facts and the
          answers below. When it is unsure, the customer&apos;s question lands in the
          learning queue. Answer it once and every future customer benefits.
        </p>
      </div>

      <KnowledgeManager
        entries={entries}
        gaps={gaps}
        persistent={persistent}
        builtInCount={builtInKnowledge.length}
      />
    </div>
  );
}
