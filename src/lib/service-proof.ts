/*
 * Real proof for the public service pages: published job photos, verified
 * reviews and the Proof Scorecard. Everything comes from job records and
 * verified reviews; when there is nothing real yet, sections stay hidden
 * rather than showing placeholders.
 */
import { listSubmissions } from "./db";
import { listJobs, scorecard, SCORECARD_MIN_JOBS, type Scorecard } from "./jobs";
import { listReviews, summarize, toPublic, type PublicReview } from "./reviews";
import { getServiceGroup } from "./site";

export type LiveWorkPhoto = { url: string; caption: string; area: string; service: string; serviceId: string; at: string };

async function safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    console.error("[service-proof]", err);
    return fallback;
  }
}

/** Photos staff marked "Publish to gallery", newest first, area only. */
export async function getLiveWork(serviceId?: string, limit = 8): Promise<LiveWorkPhoto[]> {
  return safe(async () => {
    const [jobs, subs] = await Promise.all([listJobs(), listSubmissions({ limit: 1000 })]);
    const byId = new Map(subs.map((s) => [s.id, s]));
    const out: LiveWorkPhoto[] = [];
    for (const j of jobs) {
      const s = byId.get(j.submissionId);
      if (!s || (serviceId && s.serviceCategory !== serviceId)) continue;
      for (const p of j.photos) {
        if (!p.publish) continue;
        out.push({
          url: p.url,
          caption: p.caption || s.service || "Finished work",
          area: s.city || "Greater Accra",
          service: getServiceGroup(s.serviceCategory)?.short ?? "Electrical",
          serviceId: s.serviceCategory,
          at: p.at,
        });
      }
    }
    return out.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
  }, []);
}

export async function getServiceReviews(
  reviewService?: string,
  limit = 3,
): Promise<{ reviews: PublicReview[]; count: number; average: number | null }> {
  return safe(async () => {
    const all = (await listReviews({ publishedOnly: true })).filter(
      (r) => r.kind === "job" && (!reviewService || r.service === reviewService),
    );
    const { count, average } = summarize(all);
    return { reviews: all.slice(0, limit).map(toPublic), count, average };
  }, { reviews: [], count: 0, average: null });
}

/** The public scorecard, or null until enough jobs stand behind the numbers. */
export async function getPublicScorecard(): Promise<Scorecard | null> {
  return safe(async () => {
    const [jobs, subs] = await Promise.all([listJobs(), listSubmissions({ limit: 1000 })]);
    const card = scorecard(subs, jobs);
    return card.jobsHandedOver >= SCORECARD_MIN_JOBS ? card : null;
  }, null);
}
