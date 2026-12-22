export type SubmissionStatus =
  | "new"
  | "contacted"
  | "quoted"
  | "scheduled"
  | "in_progress"
  | "completed"
  | "paid"
  | "cancelled";

/** Order matches the six customer stages shown on /track and the homepage. */
export const submissionStatuses: SubmissionStatus[] = [
  "new",
  "contacted",
  "quoted",
  "scheduled",
  "in_progress",
  "completed",
  "paid",
  "cancelled",
];

/** Staff-facing names for each status (team inbox). */
export const submissionStatusLabels: Record<SubmissionStatus, string> = {
  new: "New",
  contacted: "In review",
  quoted: "Quote sent",
  scheduled: "Scheduled",
  in_progress: "In progress",
  completed: "Done",
  paid: "Paid",
  cancelled: "Cancelled",
};

export type SubmissionRecord = {
  id: string;
  ref: string;
  type: string;
  name: string;
  email: string;
  phone: string;
  serviceCategory: string;
  service: string | null;
  propertyType: string | null;
  address: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  preferredDate: string | null;
  preferredTime: string | null;
  urgency: string;
  budget: string | null;
  details: string;
  photos: string[] | null;
  referral: string | null;
  status: SubmissionStatus;
  source: string | null;
  /** Staff member handling the request (team portal). */
  assignedTo?: string | null;
  /** Voice note recorded in the booking flow. */
  voiceNote?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type NewSubmission = Omit<
  SubmissionRecord,
  "id" | "ref" | "status" | "createdAt" | "updatedAt"
>;

/* --------------------------------- Orders --------------------------------- */

export type OrderStatus =
  | "pending"
  | "paid"
  | "failed"
  | "packing"
  | "out_for_delivery"
  | "ready_for_pickup"
  | "delivered"
  | "cancelled"
  | "refunded";

export const orderStatusLabels: Record<OrderStatus, string> = {
  pending: "Awaiting payment",
  paid: "Paid",
  failed: "Payment failed",
  packing: "Packing",
  out_for_delivery: "Out for delivery",
  ready_for_pickup: "Ready for pickup",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

export type OrderItem = {
  slug: string;
  name: string;
  brand: string;
  category: string;
  unit: string;
  qty: number;
  /** Unit price in pesewas (GHS × 100). */
  unitPricePesewas: number;
  /** Line total in pesewas. */
  lineTotalPesewas: number;
};

export type OrderRecord = {
  id: string;
  reference: string;
  status: OrderStatus;
  /** Total charged, in pesewas. */
  amount: number;
  currency: "GHS";
  email: string;
  name: string;
  phone: string;
  location: string | null;
  fulfilment: string;
  items: OrderItem[];
  paystackReference: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type NewOrder = Omit<
  OrderRecord,
  "id" | "status" | "paystackReference" | "paidAt" | "createdAt" | "updatedAt"
>;

/* ----------------------------- Assistant knowledge ------------------------ */

export type KnowledgeRecord = {
  id: string;
  question: string;
  answer: string;
  keywords: string[];
  createdAt: string;
  updatedAt: string;
};

export type KnowledgeGapStatus = "open" | "answered" | "dismissed";

export type KnowledgeGapRecord = {
  id: string;
  question: string;
  questionKey: string;
  status: KnowledgeGapStatus;
  count: number;
  answer: string | null;
  createdAt: string;
  lastSeenAt: string;
};

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function makeRef(): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(2);
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  let rand = "";
  for (let i = 0; i < 4; i++) {
    rand += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return `PF-${y}${m}${d}-${rand}`;
}

/** "EELS-YYMMDD-" prefix for Contact Hub references, in Ghana time (GMT). */
export function contactRefPrefix(now: Date = new Date()): string {
  const y = String(now.getUTCFullYear()).slice(2);
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `EELS-${y}${m}${d}-`;
}
