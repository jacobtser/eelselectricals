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
import { CacheTags, cachedRead } from "./public-cache";

export type LiveWorkPhoto = { url: string; caption: string; area: string; service: string; serviceId: string; at: string };

/**
 * Public pages read these through the shared cache (see public-cache.ts), so
 * page refreshes don't keep the database awake. A failure is not cached.
 */
async function safe<A extends unknown[], T>(
  read: (...args: A) => Promise<T>,
  args: A,
  fallback: T,
): Promise<T> {
  try {
    return await read(...args);
  } catch (err) {
    console.error("[service-proof]", err);
    return fallback;
  }
}

/** Photos staff marked "Publish to gallery", newest first, area only. */
const readLiveWork = cachedRead(
  "live-work-v1",
  CacheTags.proof,
  async (serviceId: string | null, limit: number): Promise<LiveWorkPhoto[]> => {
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
  },
);

export async function getLiveWork(serviceId?: string, limit = 8): Promise<LiveWorkPhoto[]> {
  return safe(readLiveWork, [serviceId ?? null, limit], []);
}

type ServiceReviews = { reviews: PublicReview[]; count: number; average: number | null };

const readServiceReviews = cachedRead(
  "service-reviews-v1",
  CacheTags.proof,
  async (reviewService: string | null, limit: number): Promise<ServiceReviews> => {
    const all = (await listReviews({ publishedOnly: true })).filter(
      (r) => r.kind === "job" && (!reviewService || r.service === reviewService),
    );
    const { count, average } = summarize(all);
    return { reviews: all.slice(0, limit).map(toPublic), count, average };
  },
);

export async function getServiceReviews(reviewService?: string, limit = 3): Promise<ServiceReviews> {
  return safe(readServiceReviews, [reviewService ?? null, limit], { reviews: [], count: 0, average: null });
}

const readPublicScorecard = cachedRead(
  "public-scorecard-v1",
  CacheTags.proof,
  async (): Promise<Scorecard | null> => {
    const [jobs, subs] = await Promise.all([listJobs(), listSubmissions({ limit: 1000 })]);
    const card = scorecard(subs, jobs);
    return card.jobsHandedOver >= SCORECARD_MIN_JOBS ? card : null;
  },
);

/** The public scorecard, or null until enough jobs stand behind the numbers. */
export async function getPublicScorecard(): Promise<Scorecard | null> {
  return safe(readPublicScorecard, [], null);
}
