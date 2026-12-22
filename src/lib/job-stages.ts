/*
 * Job stages and job-file types, shared by server code and staff/customer
 * screens. No server-only imports here (see ./jobs for storage).
 */
export const jobStages = [
  { id: "received", label: "Request received" },
  { id: "reviewed", label: "Reviewed by EELS" },
  { id: "quote_approved", label: "Quote approved" },
  { id: "scheduled", label: "Visit scheduled" },
  { id: "on_the_way", label: "Technician on the way" },
  { id: "in_progress", label: "Work in progress" },
  { id: "testing", label: "Testing" },
  { id: "handover", label: "Handover pack ready" },
  { id: "paid", label: "Payment" },
  { id: "follow_up", label: "Follow-up check" },
] as const;
export type JobStage = (typeof jobStages)[number]["id"];

export function isJobStage(v: unknown): v is JobStage {
  return typeof v === "string" && jobStages.some((s) => s.id === v);
}
export const stageIndex = (s: JobStage) => jobStages.findIndex((x) => x.id === s);

export const photoStages = ["before", "during", "after", "board", "fault"] as const;
export type PhotoStage = (typeof photoStages)[number];

export type JobPhoto = { url: string; stage: PhotoStage; caption: string; at: string; publish: boolean };
export type TestRow = {
  circuit: string;
  breaker: string;
  insulation: string;
  earthLoop: string;
  rcdMs: string;
  result: "pass" | "fix" | "";
};
export type Material = { name: string; brand: string; warranty: string };
export type ExtraWork = {
  id: string;
  text: string;
  amount: number | null;
  status: "pending" | "approved" | "declined";
  at: string;
  decidedAt: string | null;
};
export type JobNote = { from: "customer" | "team"; name: string; text: string; at: string };

export type JobFile = {
  submissionId: string;
  ref: string;
  stage: JobStage;
  stageTimes: Partial<Record<JobStage, string>>;
  quote: {
    amount: number | null;
    summary: string;
    sentAt: string | null;
    approvedAt: string | null;
    approvedName: string | null;
  };
  technician: { staffId: string | null; name: string; certNo: string };
  /** Honest arrival estimate typed by dispatch, e.g. "about 20 min". */
  eta: string;
  photos: JobPhoto[];
  tests: TestRow[];
  materials: Material[];
  workDone: string;
  advice: string;
  warranty: string;
  nextService: string;
  extras: ExtraWork[];
  notes: JobNote[];
  handover: {
    code: string | null;
    issuedAt: string | null;
    customerName: string | null;
    customerSignedAt: string | null;
  };
  firstReplyAt: string | null;
  arrivedAt: string | null;
  /** Set when a second visit was needed to finish the job. */
  returnVisit: boolean;
  updatedAt: string;
};
