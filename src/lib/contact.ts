/*
 * Contact Hub logic shared by the /contact page, /track and the contact API.
 * Every number, hour and area comes from `site` in ./site, so the hub never
 * shows contact details that differ from the rest of the website.
 */
import { site, solarEvWaLink, waLink } from "./site";

/* ------------------------------ Opening hours ------------------------------ */

/**
 * Opening hours in Ghana time. Ghana uses GMT all year (no daylight saving),
 * so UTC hours and days are Ghana hours and days.
 * Day numbers follow Date#getUTCDay: 0 = Sunday … 6 = Saturday.
 * Must match the human-readable `site.hours`.
 */
const OPENING: Record<number, { open: number; close: number } | null> = {
  0: null, // Sunday — closed, emergency line only
  1: { open: 7, close: 19 },
  2: { open: 7, close: 19 },
  3: { open: 7, close: 19 },
  4: { open: 7, close: 19 },
  5: { open: 7, close: 19 },
  6: { open: 8, close: 18 }, // Saturday
};

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** First reply promise during opening hours, in minutes. */
export const REPLY_MINUTES = 30;

export type OpenStatus = {
  open: boolean;
  /** e.g. "Open now — we reply within 30 minutes" */
  label: string;
  /** e.g. "Closes 7:00 PM" or "We reopen Monday 7:00 AM" */
  detail: string;
  /** Short phrase used in confirmations, e.g. "within 30 minutes" */
  replyPromise: string;
};

function formatHour(h: number): string {
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:00 ${suffix}`;
}

/** Next opening time after `now`, as "Monday 7:00 AM" (or "today 7:00 AM"). */
function nextOpening(now: Date): string {
  const day = now.getUTCDay();
  const hour = now.getUTCHours() + now.getUTCMinutes() / 60;
  const today = OPENING[day];
  if (today && hour < today.open) return `today ${formatHour(today.open)}`;
  for (let i = 1; i <= 7; i++) {
    const d = (day + i) % 7;
    const slot = OPENING[d];
    if (slot) {
      const name = i === 1 ? "tomorrow" : DAY_NAMES[d];
      return `${name} ${formatHour(slot.open)}`;
    }
  }
  return "on our next working day";
}

export function openStatus(now: Date = new Date()): OpenStatus {
  const day = now.getUTCDay();
  const hour = now.getUTCHours() + now.getUTCMinutes() / 60;
  const slot = OPENING[day];
  if (slot && hour >= slot.open && hour < slot.close) {
    return {
      open: true,
      label: `Open now — we reply within ${REPLY_MINUTES} minutes`,
      detail: `Closes ${formatHour(slot.close)} today`,
      replyPromise: `within ${REPLY_MINUTES} minutes`,
    };
  }
  const reopen = nextOpening(now);
  return {
    open: false,
    label: `Closed — we reopen ${reopen}`,
    detail: "The emergency line is available.",
    replyPromise: `within ${REPLY_MINUTES} minutes of reopening (${reopen})`,
  };
}

/* ------------------------------- Phone numbers ----------------------------- */

/**
 * Normalises a Ghana phone number to "+233 XX XXX XXXX".
 * Accepts "0244123456", "244123456", "+233244123456", "233 24 412 3456".
 * Returns null when the input is not a valid Ghana mobile/landline length.
 * Numbers from other countries (starting "+" but not "+233") are kept as typed.
 */
export function normalizeGhanaPhone(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (raw.startsWith("+") && !raw.startsWith("+233")) {
    return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  }
  let national: string;
  if (digits.startsWith("233")) national = digits.slice(3);
  else if (digits.startsWith("0")) national = digits.slice(1);
  else national = digits;
  if (national.startsWith("0")) national = national.slice(1);
  if (national.length !== 9) return null;
  return `+233 ${national.slice(0, 2)} ${national.slice(2, 5)} ${national.slice(5)}`;
}

/** Digits only, in international form, for comparing two numbers. */
export function phoneKey(input: string): string {
  const n = normalizeGhanaPhone(input);
  return (n ?? input).replace(/\D/g, "");
}

/* ---------------------------------- Reasons -------------------------------- */

export type ReasonId = "emergency" | "quote" | "book" | "materials" | "solar" | "question";

export const reasons: {
  id: ReasonId;
  title: string;
  hint: string;
  /** Where the request ends up — shown on the card so customers know. */
  goesTo: string;
}[] = [
  {
    id: "emergency",
    title: "Emergency right now",
    hint: "Sparks, burning smell or no power",
    goesTo: `Emergency line ${site.emergencyPhone.label}`,
  },
  {
    id: "quote",
    title: "Get a quote",
    hint: "Price for wiring, repairs or an installation",
    goesTo: "Our team inbox",
  },
  {
    id: "book",
    title: "Book a visit",
    hint: "Choose a day for an electrician to come",
    goesTo: "Scheduling",
  },
  {
    id: "materials",
    title: "Order materials",
    hint: "Breakers, cable, lighting and more",
    goesTo: `Shop or WhatsApp ${site.phones[0].label}`,
  },
  {
    id: "solar",
    title: "Solar or EV",
    hint: "Solar, inverter, battery or EV charging",
    goesTo: `Specialist ${site.solarEv.label}`,
  },
  {
    id: "question",
    title: "Question, complaint or feedback",
    hint: "Anything else — we read every message",
    goesTo: "Email and our team inbox",
  },
];

export function isReasonId(v: unknown): v is ReasonId {
  return typeof v === "string" && reasons.some((r) => r.id === v);
}

export const emergencyWaMessage =
  "EMERGENCY — I need an electrician urgently.\n\nMy location: \nWhat is happening: \nIs anyone at risk: ";

export const emergencyWaLink = () =>
  waLink(emergencyWaMessage, site.emergencyPhone.tel.replace(/\D/g, ""));

export const materialsWaLink = () =>
  waLink(`Hello ${site.shortName}, I'd like to order some materials:\n\n`);

export const solarWaLink = () =>
  solarEvWaLink("Hello EELS, I'd like to speak with your solar & EV specialist.");

/* ------------------------------ Form choices ------------------------------- */

export const areaOptions = [
  "Kasoa",
  "Tema",
  "Kpone",
  "East Legon",
  "Other Greater Accra",
] as const;

export const propertyOptions = ["Home", "Shop / office", "Other"] as const;

export const serviceOptions = [
  "Wiring",
  "Repairs",
  "Distribution board",
  "Solar and backup",
  "Testing",
  "Other",
] as const;

export const contactMethodOptions = ["Call", "WhatsApp", "Email"] as const;

export const contactTimeOptions = [
  "Any time",
  "Morning (7 AM – 12 PM)",
  "Afternoon (12 – 4 PM)",
  "Evening (4 – 7 PM)",
] as const;

export const topicOptions = ["Question", "Complaint", "Feedback", "Payment"] as const;

export const solarInterestOptions = [
  "Solar panels",
  "Inverter / batteries",
  "Full solar backup system",
  "EV charger",
  "Existing system not working",
  "Not sure yet",
] as const;

/* ------------------------------ Request stages ----------------------------- */

/** The six stages already explained on the homepage ("How it works"). */
export const stages = [
  "Request",
  "Review",
  "Quote and approval",
  "Schedule",
  "Work and testing",
  "Payment and follow-up",
] as const;

/**
 * Maps the admin status of a request to the stage the customer sees.
 * Statuses come from SubmissionStatus in ./types.
 */
export function stageForStatus(status: string): { index: number; label: string; note?: string } {
  switch (status) {
    case "new":
      return { index: 0, label: stages[0] };
    case "contacted":
      return { index: 1, label: stages[1] };
    case "quoted":
      return { index: 2, label: stages[2] };
    case "scheduled":
      return { index: 3, label: stages[3] };
    case "in_progress":
      return { index: 4, label: stages[4] };
    case "completed":
      return { index: 5, label: stages[5], note: "The work is done. We will check in with you afterwards." };
    case "paid":
      return { index: 5, label: stages[5], note: "Paid — thank you." };
    case "cancelled":
      return { index: -1, label: "Closed", note: "This request was closed. Contact us if that is not right." };
    default:
      return { index: 0, label: stages[0] };
  }
}

/* ----------------------------------- FAQ ----------------------------------- */

/** Answers use only facts already published elsewhere on the site. */
export const faqs: { q: string; a: string; link?: { href: string; label: string } }[] = [
  {
    q: "What do I do during a power cut or electrical fault?",
    a: "If you see sparks, smoke or smell burning, keep away and switch off at the main breaker only if it is safe to reach. Check whether neighbours also have no power — if they do, it may be a network fault. For anything dangerous, call our emergency line.",
  },
  {
    q: "How does the quote process work?",
    a: "Send us what you need, with photos if you have them. We review the details, ask anything missing, then give you a clear price. No work starts before you approve it.",
    link: { href: "/book?type=quote", label: "Request a quote" },
  },
  {
    q: "Which areas do you cover?",
    a: `We work across ${site.serviceArea}. Ask us if you are further away.`,
  },
  {
    q: "What payment methods do you accept?",
    a: "Mobile Money, card, bank transfer and cash. Shop orders can also be paid online at checkout when it is available.",
    link: { href: "/payment", label: "Payment information" },
  },
  {
    q: "What warranty do I get?",
    a: "Work is tested before handover. Materials carry the manufacturer warranty shown on each product page in our shop.",
  },
  {
    q: "How do I order materials, and can I pick them up?",
    a: "Order in the shop or on WhatsApp. We deliver across Greater Accra, send nationwide by courier, or you can pick up from our workshop.",
    link: { href: "/shop", label: "Go to the shop" },
  },
  {
    q: "Can I change or cancel a booking?",
    a: "Yes. Call or WhatsApp us with your reference number and we will move or cancel it.",
  },
  {
    q: "How do I report a problem after a job is finished?",
    a: "Use the “Question, complaint or feedback” option above and choose Complaint, or call us. Include your reference number if you have it.",
  },
];
