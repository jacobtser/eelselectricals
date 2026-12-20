import { isPersistent, listProductImages } from "./db";
import { paystackConfigured, paystackMode } from "./paystack";
import { smsConfigured } from "./sms";
import { site } from "./site";
import { cloudinaryConfig } from "./uploads";
import { imageGenerationConfigured } from "./product-image-ai";
import { products } from "./products";

export type ReadinessStatus = "ready" | "action" | "optional";

export type ReadinessCheck = {
  id: string;
  title: string;
  status: ReadinessStatus;
  summary: string;
  action?: string;
  env?: string[];
};

export type LaunchReadiness = {
  checks: ReadinessCheck[];
  ready: number;
  action: number;
  optional: number;
  siteUrl: string;
  webhookUrl: string;
};

function envSet(name: string): boolean {
  return Boolean(process.env[name]?.trim());
}

/**
 * Summarises which production integrations are configured without ever
 * returning secret values. Used by /admin/readiness.
 */
export async function getLaunchReadiness(): Promise<LaunchReadiness> {
  const inProduction = process.env.NODE_ENV === "production";
  const persistent = await isPersistent();
  const assignedImages = await listProductImages().catch(() => []);
  const webhookUrl = `${site.url}/api/paystack/webhook`;
  const checks: ReadinessCheck[] = [];

  checks.push({
    id: "database",
    title: "Database persistence",
    status: persistent ? "ready" : "action",
    summary: persistent
      ? "Postgres is connected. Service requests, shop orders, product photos and learned assistant answers survive deploys."
      : "No DATABASE_URL is set. Submissions are saved to a local file and will disappear on a serverless host.",
    action: persistent
      ? undefined
      : "Create a free Neon Postgres database, connect it in Vercel so DATABASE_URL is set, then redeploy.",
    env: persistent ? undefined : ["DATABASE_URL"],
  });

  const hasAuthSecret = envSet("AUTH_SECRET");
  const hasAdminPassword = envSet("ADMIN_PASSWORD");
  const adminUser = process.env.ADMIN_USERNAME?.trim() || "admin";
  const adminSecure = hasAuthSecret && hasAdminPassword;
  checks.push({
    id: "admin",
    title: "Admin security",
    status: adminSecure ? "ready" : "action",
    summary: adminSecure
      ? `Admin login is protected by a signed session cookie for user "${adminUser}".`
      : "Admin login is not fully configured, so sign-in will fail in production.",
    action: adminSecure
      ? "Use a strong password and rotate ADMIN_PASSWORD and AUTH_SECRET if either is ever shared."
      : "Set ADMIN_PASSWORD and a long random AUTH_SECRET in Vercel (all environments), then redeploy.",
    env: adminSecure ? undefined : ["ADMIN_USERNAME", "ADMIN_PASSWORD", "AUTH_SECRET"],
  });

  const payMode = paystackMode();
  if (payMode === "live") {
    checks.push({
      id: "payments",
      title: "Online payments (Paystack)",
      status: "ready",
      summary: "A live Paystack key is active. Card and Mobile Money checkout is enabled at the cart.",
      action: `Confirm the Paystack webhook URL is ${webhookUrl} and run one small live test transaction.`,
    });
  } else if (payMode === "test") {
    const enabled = paystackConfigured();
    checks.push({
      id: "payments",
      title: "Online payments (Paystack)",
      status: inProduction ? "action" : "optional",
      summary: inProduction
        ? enabled
          ? "A Paystack test key is explicitly enabled in production. Customers cannot pay with real cards or Mobile Money."
          : "A Paystack test key is present in production, so online checkout is disabled."
        : "A Paystack test key is active in this non-production environment. Real payments are disabled.",
      action: inProduction
        ? `Replace PAYSTACK_SECRET_KEY in Vercel Production with your live key (sk_live_...), remove PAYSTACK_ALLOW_TEST_MODE, set the Paystack webhook to ${webhookUrl}, then redeploy.`
        : "Production will still need a live key (sk_live_...) before launch.",
      env: inProduction ? ["PAYSTACK_SECRET_KEY", "PAYSTACK_ALLOW_TEST_MODE"] : undefined,
    });
  } else {
    checks.push({
      id: "payments",
      title: "Online payments (Paystack)",
      status: "action",
      summary:
        "No valid Paystack secret key is configured. Online checkout is hidden and customers can only order through WhatsApp or manual payment.",
      action: `Add PAYSTACK_SECRET_KEY (sk_live_...) in Vercel Production, set the Paystack webhook to ${webhookUrl}, then redeploy.`,
      env: ["PAYSTACK_SECRET_KEY"],
    });
  }

  const arkesel = smsConfigured();
  const senderId = (process.env.ARKESEL_SENDER_ID || "EELS").trim().slice(0, 11);
  if (!arkesel) {
    checks.push({
      id: "sms",
      title: "Owner SMS alerts (Arkesel)",
      status: "action",
      summary:
        "No Arkesel API key is configured, so no SMS alerts are sent when bookings, quotes, messages or paid orders arrive.",
      action:
        "Register sender ID EELS in Arkesel and top up a small credit balance. Add ARKESEL_API_KEY, set ARKESEL_SENDER_ID=EELS and SMS_TO to the owner's phone number, then redeploy.",
      env: ["ARKESEL_API_KEY", "ARKESEL_SENDER_ID", "SMS_TO"],
    });
  } else if (senderId !== "EELS") {
    checks.push({
      id: "sms",
      title: "Owner SMS alerts (Arkesel)",
      status: "action",
      summary: `SMS is connected, but the sender ID is "${senderId}" instead of the approved "EELS".`,
      action: "Change ARKESEL_SENDER_ID to EELS in Vercel and redeploy so messages carry the right business name.",
      env: ["ARKESEL_SENDER_ID"],
    });
  } else {
    checks.push({
      id: "sms",
      title: "Owner SMS alerts (Arkesel)",
      status: "ready",
      summary: "Owner SMS alerts are enabled with sender ID EELS.",
    });
  }

  const resend = envSet("RESEND_API_KEY");
  const fromRaw = process.env.EMAIL_FROM?.trim() || "";
  const fromIsOnboarding = !fromRaw || /onboarding@resend\.dev/i.test(fromRaw);
  if (!resend) {
    checks.push({
      id: "email",
      title: "Email alerts & receipts (Resend)",
      status: "action",
      summary:
        "No Resend API key is configured, so customer confirmations and owner email alerts are skipped.",
      action:
        "Add RESEND_API_KEY, verify a sending domain in Resend, set EMAIL_FROM to an address on that domain, set OWNER_EMAIL to the mailbox the owner reads, then redeploy.",
      env: ["RESEND_API_KEY", "EMAIL_FROM", "OWNER_EMAIL"],
    });
  } else if (fromIsOnboarding) {
    checks.push({
      id: "email",
      title: "Email alerts & receipts (Resend)",
      status: "action",
      summary:
        "A Resend key is set, but EMAIL_FROM is missing or still uses Resend's onboarding address. Customer confirmations will not deliver reliably.",
      action:
        "Verify a sending domain in Resend and set EMAIL_FROM (for example EELS Electrical <notifications@yourdomain.com>). OWNER_EMAIL chooses where owner alerts go.",
      env: ["EMAIL_FROM", "OWNER_EMAIL"],
    });
  } else {
    checks.push({
      id: "email",
      title: "Email alerts & receipts (Resend)",
      status: "ready",
      summary: `Resend is connected. Emails are sent from ${fromRaw}.`,
    });
  }

  const waProvider = (process.env.WHATSAPP_PROVIDER || "").trim().toLowerCase();
  const metaConfigured = envSet("WHATSAPP_TOKEN") && envSet("WHATSAPP_PHONE_NUMBER_ID");
  const callMeBotConfigured = envSet("CALLMEBOT_PHONE") && envSet("CALLMEBOT_APIKEY");
  const tryMeta =
    waProvider === "meta" ? metaConfigured : waProvider === "callmebot" ? false : metaConfigured;
  const tryCallMeBot =
    waProvider === "callmebot"
      ? callMeBotConfigured
      : waProvider === "meta"
        ? false
        : !metaConfigured && callMeBotConfigured;
  if (tryMeta) {
    const template = envSet("WHATSAPP_TEMPLATE_NAME");
    checks.push({
      id: "whatsapp",
      title: "Owner WhatsApp alerts",
      status: template ? "ready" : "action",
      summary: template
        ? "Meta WhatsApp Cloud API is configured with an approved template for automatic owner alerts."
        : "Meta WhatsApp is connected, but no template name is set. Business-initiated messages will fail outside the 24-hour customer-service window.",
      action: template
        ? undefined
        : "Create an approved utility template (for example eels_owner_alert) and set WHATSAPP_TEMPLATE_NAME, then redeploy.",
      env: template ? undefined : ["WHATSAPP_TEMPLATE_NAME"],
    });
  } else if (tryCallMeBot) {
    checks.push({
      id: "whatsapp",
      title: "Owner WhatsApp alerts",
      status: "ready",
      summary: "CallMeBot WhatsApp alerts are configured as the owner notification channel.",
    });
  } else {
    const misconfiguredMeta = waProvider === "meta" && !metaConfigured;
    checks.push({
      id: "whatsapp",
      title: "Owner WhatsApp alerts",
      status: "optional",
      summary: misconfiguredMeta
        ? "WHATSAPP_PROVIDER is set to Meta, but WHATSAPP_TOKEN and/or WHATSAPP_PHONE_NUMBER_ID are missing, so automatic WhatsApp alerts are off. Manual wa.me links still work."
        : "No automatic WhatsApp provider is configured. Manual wa.me links stay available; SMS and email remain the owner alert channels.",
      action:
        "Optional: add WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID and an approved WHATSAPP_TEMPLATE_NAME (for example eels_owner_alert).",
      env: ["WHATSAPP_TOKEN", "WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_TEMPLATE_NAME"],
    });
  }

  const cloudinary = Boolean(cloudinaryConfig());
  const aiPhotos = imageGenerationConfigured();
  if (!cloudinary) {
    checks.push({
      id: "photos",
      title: "Product photo storage",
      status: "optional",
      summary:
        "Cloudinary is not configured. Photos uploaded from Product photos are written to local disk and will disappear on Vercel deploys." +
        (assignedImages.length
          ? ` ${assignedImages.length} product photo${assignedImages.length === 1 ? "" : "s"} currently assigned.`
          : " No product photos are assigned yet; illustrations are shown."),
      action:
        "Optional: create an unsigned upload preset in Cloudinary and add CLOUDINARY_CLOUD_NAME and CLOUDINARY_UPLOAD_PRESET so uploads persist." +
        (aiPhotos
          ? " AI photo generation is available with the current Gemini key."
          : " AI photo generation also needs GEMINI_API_KEY."),
      env: ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_UPLOAD_PRESET"],
    });
  } else {
    checks.push({
      id: "photos",
      title: "Product photo storage",
      status: assignedImages.length ? "ready" : "optional",
      summary:
        `Cloudinary uploads are enabled. ${assignedImages.length} of ${products.length} products have an assigned photo.` +
        (aiPhotos ? " AI photo generation is also available." : ""),
      action: assignedImages.length
        ? undefined
        : "Upload real photos for your top sellers from Product photos. AI generation can draft the rest.",
    });
  }

  let hostname = site.domain;
  try {
    hostname = new URL(site.url).hostname;
  } catch {
    // Keep the configured host if the URL is malformed.
  }
  const onVercelSubdomain = hostname.endsWith(".vercel.app");
  checks.push({
    id: "domain",
    title: "Custom domain & external links",
    status: onVercelSubdomain ? "optional" : "ready",
    summary: onVercelSubdomain
      ? `The canonical site is on ${hostname}. Everything works, but a branded domain looks more established.`
      : `The canonical site is ${site.url}.`,
    action: onVercelSubdomain
      ? "Optional: connect a custom domain in Vercel, update NEXT_PUBLIC_SITE_URL, and redeploy. If the URL changes, update external links too."
      : "If the domain ever changes, update external links and environment variables.",
  });
  checks.push({
    id: "assistant",
    title: "AI support assistant",
    status: envSet("GEMINI_API_KEY") ? "ready" : "optional",
    summary: envSet("GEMINI_API_KEY")
      ? "Gemini is configured. The assistant answers from the catalogue and learned answers, with a fallback when offline."
      : "GEMINI_API_KEY is missing, so the assistant uses local fallback replies and logs unanswered questions to the learning queue.",
    action: envSet("GEMINI_API_KEY")
      ? undefined
      : "Optional: add GEMINI_API_KEY to enable AI answers.",
    env: envSet("GEMINI_API_KEY") ? undefined : ["GEMINI_API_KEY"],
  });

  return {
    checks,
    ready: checks.filter((c) => c.status === "ready").length,
    action: checks.filter((c) => c.status === "action").length,
    optional: checks.filter((c) => c.status === "optional").length,
    siteUrl: site.url,
    webhookUrl,
  };
}
