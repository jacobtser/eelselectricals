import { z } from "zod";

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const phoneRe = /^[+()\-.\s\d]{7,20}$/;
/** Local-disk uploads (/api/uploads/<uuid>.<ext>) or Cloudinary delivery URLs. */
export const photoUrlRe =
  /^(?:\/api\/uploads\/[a-f0-9-]{36}\.(?:jpg|jpeg|png|webp|gif|avif|heic|heif)|https:\/\/res\.cloudinary\.com\/[A-Za-z0-9_-]+\/image\/upload\/[A-Za-z0-9_./,:-]+)$/i;

export const submissionTypes = ["appointment", "order", "quote", "contact"] as const;
/** Keep in sync with `serviceGroups` in `src/lib/site.ts`, plus care plans and "other". */
export const serviceCategories = [
  "home-electrical",
  "commercial-industrial",
  "solar-backup",
  "testing-safety",
  "emergency",
  "projects-contracts",
  "automation-instrumentation",
  "home-appliances",
  "plan-drawing",
  "mining",
  "energy-audits",
  "lightning-earthing",
  "ev-charging",
  "smart-home-cctv",
  "care-plan",
  "other",
] as const;

/** Voice notes from the booking flow: local uploads or Cloudinary (stored as "video"). */
export const voiceUrlRe =
  /^(?:\/api\/uploads\/[a-f0-9-]{36}\.(?:webm|ogg|m4a|mp3|wav)|https:\/\/res\.cloudinary\.com\/[A-Za-z0-9_-]+\/video\/upload\/[A-Za-z0-9_./,:-]+)$/i;
export const urgencyLevels = ["emergency", "this-week", "flexible"] as const;

export const submissionSchema = z
  .object({
    type: z.enum(submissionTypes).default("appointment"),
    name: z.string().trim().min(2, "Please enter your full name.").max(80),
    // Email is optional: many customers book from a phone with WhatsApp only.
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(254, "Enter a valid email address.")
      .regex(emailRe, "Enter a valid email address.")
      .optional()
      .or(z.literal(""))
      .transform((v) => v ?? ""),
    phone: z
      .string()
      .trim()
      .regex(phoneRe, "Enter a valid phone number.")
      .refine(
        (v) => v.replace(/\D/g, "").length >= 7,
        "Enter a valid phone number.",
      )
      .transform((v) => v.replace(/\s+/g, " ").trim()),
    serviceCategory: z.enum(serviceCategories).default("other"),
    /** Fixed-price job picked in the booking flow (services catalogue id). */
    jobId: z.string().trim().max(40).regex(/^[a-z0-9-]*$/).optional().or(z.literal("")),
    voiceNote: z.string().max(500).regex(voiceUrlRe, "Invalid voice note.").nullable().optional().or(z.literal("")),
    service: z.string().trim().max(120).optional().or(z.literal("")),
    propertyType: z.string().trim().max(60).optional().or(z.literal("")),
    address: z.string().trim().max(160).optional().or(z.literal("")),
    city: z.string().trim().max(80).optional().or(z.literal("")),
    /** GhanaPost GPS digital address, e.g. GA-123-4567 */
    gpsAddress: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^([A-Z]{2}-?\d{3,4}-?\d{3,4})?$/, "Enter a GhanaPost GPS address like GA-123-4567.")
      .optional(),
    landmark: z.string().trim().max(100).optional().or(z.literal("")),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    preferredDate: z.string().trim().max(30).optional().or(z.literal("")),
    preferredTime: z.string().trim().max(30).optional().or(z.literal("")),
    urgency: z.enum(urgencyLevels).default("flexible"),
    budget: z.string().trim().max(60).optional().or(z.literal("")),
    details: z.string().trim().min(10, "Tell us a little more (10+ characters).").max(2000),
    // Only URLs produced by our own /api/upload endpoint are accepted, so a
    // crafted request can't plant arbitrary links in the admin dashboard.
    photos: z
      .array(z.string().max(500).regex(photoUrlRe, "Invalid photo reference."))
      .max(5)
      .nullable()
      .optional(),
    referral: z.string().trim().max(80).optional().or(z.literal("")),
    consent: z.boolean().refine((v) => v === true, "Please accept so we can contact you."),
    // basic anti-spam honeypot: must be empty
    company: z.string().max(0).optional().or(z.literal("")),
  })
  .refine(
    (data) => data.type !== "appointment" || Boolean(data.preferredDate),
    { message: "Please choose a preferred date.", path: ["preferredDate"] },
  )
  .refine(
    (data) => data.type === "contact" || Boolean(data.referral),
    { message: "Please tell us how you heard about us.", path: ["referral"] },
  );

export type SubmissionInput = z.input<typeof submissionSchema>;
export type SubmissionData = z.output<typeof submissionSchema>;

export const checkoutFulfilmentOptions = [
  "delivery-accra",
  "delivery-nationwide",
  "pickup",
] as const;

export const checkoutSchema = z.object({
  items: z
    .array(
      z.object({
        slug: z.string().trim().min(1).max(120),
        qty: z.number().int().min(1).max(999),
      }),
    )
    .min(1, "Your cart is empty.")
    .max(50, "Too many different items in one order."),
  customer: z.object({
    name: z.string().trim().min(2, "Please enter your full name.").max(80),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(254, "Enter a valid email address.")
      .regex(emailRe, "Enter a valid email address."),
    phone: z
      .string()
      .trim()
      .regex(phoneRe, "Enter a valid phone number.")
      .refine(
        (v) => v.replace(/\D/g, "").length >= 7,
        "Enter a valid phone number.",
      )
      .transform((v) => v.replace(/\s+/g, " ").trim()),
    location: z.string().trim().max(160).optional().or(z.literal("")),
  }),
  fulfilment: z.enum(checkoutFulfilmentOptions),
});

export type CheckoutData = z.output<typeof checkoutSchema>;

export const assistantRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1, "Message cannot be empty.").max(1200),
      }),
    )
    .min(1)
    .max(16)
    .refine(
      (messages) => messages[messages.length - 1]?.role === "user",
      "The last message must be from the customer.",
    ),
  page: z.string().trim().max(200).optional(),
});

export type AssistantRequest = z.output<typeof assistantRequestSchema>;

export const assistantFeedbackSchema = z.object({
  question: z.string().trim().min(1, "Missing question.").max(1200),
  answer: z.string().trim().max(4000).optional(),
  helpful: z.boolean(),
  page: z.string().trim().max(200).optional(),
});

export type AssistantFeedback = z.output<typeof assistantFeedbackSchema>;

type Issue = { path: readonly (string | number | symbol)[]; message: string };

export function firstError(issues: readonly Issue[]) {
  return issues[0]?.message ?? "Something went wrong. Please check the form.";
}

export function fieldErrors(issues: readonly Issue[]) {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".") || "form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/* --------------------------- Contact Hub requests -------------------------- */

const contactReasons = ["quote", "solar", "question"] as const;

const optionalText = (max: number) => z.string().trim().max(max).optional().or(z.literal(""));

/**
 * Short forms on the Contact Hub. Phone is always required; email is optional
 * because many customers prefer a call or WhatsApp.
 */
export const contactRequestSchema = z
  .object({
    reason: z.enum(contactReasons),
    name: z.string().trim().min(2, "Please enter your name.").max(80),
    phone: z.string().trim().min(1, "Please enter your phone number.").max(30),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(254, "Enter a valid email address.")
      .refine((v) => v === "" || emailRe.test(v), "Enter a valid email address.")
      .optional()
      .or(z.literal("")),
    area: optionalText(60),
    propertyType: optionalText(60),
    serviceType: optionalText(60),
    topic: optionalText(40),
    interest: optionalText(60),
    contactMethod: optionalText(20),
    contactTime: optionalText(40),
    message: z
      .string()
      .trim()
      .min(10, "Tell us a little more (10+ characters).")
      .max(2000, "Please keep it under 2,000 characters."),
    photos: z
      .array(z.string().max(500).regex(photoUrlRe, "Invalid photo reference."))
      .max(5, "Up to 5 photos.")
      .optional(),
    consent: z.boolean().refine((v) => v === true, "Please tick the box so we can reply to you."),
    // Honeypot: real people never see or fill this field.
    company: z.string().max(0, "Please leave this field empty.").optional().or(z.literal("")),
  })
  .refine((d) => d.reason !== "question" || Boolean(d.topic), {
    message: "Please choose a topic.",
    path: ["topic"],
  });

export type ContactRequestInput = z.input<typeof contactRequestSchema>;
export type ContactRequestData = z.output<typeof contactRequestSchema>;

export const trackRequestSchema = z.object({
  ref: z.string().trim().min(6, "Enter your reference number.").max(40),
  phone: z.string().trim().min(7, "Enter the phone number you used.").max(30),
});
