# EELS production setup

Live site: <https://eelselectricals.vercel.app>

The site works without the optional integrations below, but online payments and
automatic owner alerts stay disabled until their keys are added.

## Launch readiness dashboard

Sign in at `/admin/login` and open `/admin/readiness`. It shows which
integrations are configured in the current environment (passwords and keys are
never displayed), the exact Paystack webhook URL to register, and a **Send test
alert** button that tries each configured owner channel. Use it after every
environment-variable change and redeploy.

## 1. Paystack (online payments)

Paystack must be created under the business owner's identity. The site uses
Paystack **hosted checkout**, so only the secret key is needed — card and Mobile
Money details are entered on Paystack's page and never touch this site.

### Create and activate the account

1. Create a Ghana account at <https://paystack.com/gh>.
2. Complete the business profile and compliance details.
   - **Starter Business:** government ID, TIN, and a personal bank account or
     mobile money number in the same name.
   - **Registered Business:** certificate of registration/incorporation, the
     relevant registration form, and TIN.
3. Add a settlement bank account or mobile money account.
4. Wait for Paystack to approve the account for **live** payments. Test mode
   works before approval; live mode does not.

### Add the keys

1. In Paystack, open **Settings → API Keys & Webhooks**.
2. Copy the **secret key**. Test keys start `sk_test_`; live keys start
   `sk_live_`. Never use a public key here and never commit the secret.
3. In Vercel, open **Project → Settings → Environment Variables** and add
   `PAYSTACK_SECRET_KEY` with a separate value per environment:
   - **Production:** your live secret key (`sk_live_...`)
   - **Preview / Development:** your test secret key (`sk_test_...`)
   Never use a public key here, and never put a test key in Production (it is
   ignored there unless `PAYSTACK_ALLOW_TEST_MODE=true`, which only exists for
   deliberate pre-activation testing).
4. Set the webhook URL to:
   `https://eelselectricals.vercel.app/api/paystack/webhook`
   (or your custom domain's `/api/paystack/webhook` once one is connected).
   Server-to-server webhooks do not follow the redirect from the old domain.
5. Redeploy the project after adding or changing the key, then confirm
   `/admin/readiness` shows **Online payments: Ready**.

The payment return URL is built automatically from `NEXT_PUBLIC_SITE_URL`, so
customers always come back to the canonical domain. On localhost it returns to
the local dev server.

### Test, then go live

1. With a test key, add a product to the cart, complete the checkout form and
   pay with a Paystack test card or test Mobile Money number.
2. Confirm the order shows as **paid** in `/admin/orders`, and that the return
   page shows the same reference and amount.
3. When Paystack activates the account, replace the test key with the live key
   and redeploy. Run one small live transaction and refund it from the Paystack
   dashboard.

A test key is intentionally ignored on the live site. If you need to test on
Vercel before activation, add `PAYSTACK_ALLOW_TEST_MODE=true`; remove it when
the live key is in place.

Checkout stays hidden while no valid key is configured, and WhatsApp/manual
ordering continues to work.

Paid orders are always recorded in `/admin/orders`. Owner SMS/email alerts also
need the Arkesel and Resend keys in sections 2 and 5; without them the payment
still succeeds but nobody is notified automatically.

## 2. Arkesel SMS (owner alerts)

Arkesel sends a text message to the owner whenever a quote, booking, contact
message, or paid order arrives.

1. Create an account at <https://account.arkesel.com/signup> and verify your
   email and phone number.
2. Register the sender ID `EELS` (1–11 characters, at least one letter).
3. Open the SMS API section and generate an API key.
4. Buy a small credit pack. GHS 20 is roughly 645–696 SMS credits; each alert is
   capped at about three SMS parts.
5. In Vercel, add:
   - `ARKESEL_API_KEY` = the API key
   - `ARKESEL_SENDER_ID` = `EELS` (already set)
   - `SMS_TO` = `233552813116` (already set; change if alerts should go elsewhere)
6. Redeploy the project.

The API key is server-side only. Do not paste it into chat or commit it.

## 3. Database and admin

Neon Postgres is already configured in Vercel. The team portal is at
`/admin/login` (it is no longer linked from the public footer, so bookmark it).

**Individual staff accounts.** Everyone has their own account, role and second
step (an authenticator app such as Google Authenticator), and every action is
recorded in `/admin/activity`.

**Admin login.** The shared details in the hosting settings (`ADMIN_USERNAME`,
default `admin`, and `ADMIN_PASSWORD`) sign in directly as the Owner at
`/admin/login`. No email or authenticator setup is needed for this login: on
first use the portal creates the Owner account for it (using
`<username>@admin.local` internally when the username is not an email).

**Staff app.** Open `/admin/login` and tap **Install the EELS Team app** (Chrome,
Edge, Samsung or Safari) to install the staff portal as its own app. It opens
straight on the team login, and admin and staff can sign in from there. Staff
who are already signed in also see a **Get the app** button in the portal bar.

**Staff accounts.** Everyone else can still have their own account, role and
second step (an authenticator app such as Google Authenticator), and every
action is recorded in `/admin/activity`. Invite team members from
`/admin/team` (Invite staff). The invite link works once for 48 hours; it is
emailed if Resend is set up, and you can always send it on WhatsApp from the
same screen.

`AUTH_SECRET` must stay set: changing it signs everyone out and resets
authenticator keys (they are encrypted with it), so everyone would need to set
up the second step again.

Roles: Owner, Manager, Sales, Technician, Stock keeper, Rider, Accountant (see
the table on `/admin/team`). Owner, Manager and Accountant enter a code on every
sign-in; others on every new device. Five wrong tries lock an account for 15
minutes; a Manager or the Owner can unlock it. Exports, role changes, invites
and resets ask for the password again. The Owner is alerted (SMS / WhatsApp /
email, whichever are set up) about new devices, repeated failed sign-ins, role
changes, disabled accounts and customer exports.

## 4. AI assistant

Gemini is configured with `gemini-3.5-flash` and a `gemini-3.5-flash-lite`
fallback. Free-tier keys have low daily limits; enable billing on the Google AI
Studio key if the assistant falls back too often.

## 5. Email, storage and optional integrations

- **Resend email (needed for customer confirmations):** add `RESEND_API_KEY`,
  `EMAIL_FROM` (for example `EELS Electrical <notifications@yourdomain.com>`),
  and `OWNER_EMAIL` (the mailbox the owner reads). Verify the sending domain in
  Resend first. Resend's default `onboarding@resend.dev` sender only delivers
  to your own Resend account address, so customer receipts will not arrive
  until a real sending domain is verified and `EMAIL_FROM` is updated.
- **Cloudinary uploads:** add `CLOUDINARY_CLOUD_NAME` and
  `CLOUDINARY_UPLOAD_PRESET` (an unsigned preset) so quote photos and product
  photos from `/admin/photos` persist on Vercel. Without these, uploads are
  written to local disk and disappear on deploys.
- **AI product photos:** `/admin/photos` can generate photos with Gemini.
  Image models need billing enabled on the Google AI Studio project.
- **Meta WhatsApp:** add `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, and an
  approved `WHATSAPP_TEMPLATE_NAME` (`eels_owner_alert`, body
  `EELS alert: {{1}}`). SMS remains the primary owner alert channel.
- **Custom domain:** no custom domain is registered yet. Once one is bought,
  add it to the Vercel project, set `NEXT_PUBLIC_SITE_URL` to it, and redeploy.

## 6. External dashboards and links

Server-to-server webhooks and search properties do not follow the redirect from
the old Vercel domain, so keep these pointed at the canonical URL:

- **Paystack webhook:** `https://eelselectricals.vercel.app/api/paystack/webhook`
  (or your custom domain equivalent).
- **Google Search Console and Bing Webmaster Tools:** verify the current domain
  and submit `https://eelselectricals.vercel.app/sitemap.xml`.
- **Google Business Profile:** set the website link to the current domain.
- **If a custom domain is connected later:** add it in Vercel, set
  `NEXT_PUBLIC_SITE_URL`, redeploy, then update all the links above plus social
  and WhatsApp profiles.

## 7. Owner verification before launch

The public site was aligned with the business details in
`PhaseForge_Complete_Developer_Implementation_and_Testing_Specification.pdf`.
The following details come from that document and **must be confirmed by the
owner before launch** (spec section 5, "Business identity" / "Credentials and
claims"):

- **Business name:** "EELS Electrical Service & Power Solutions" (short name
  "EELS").
- **Slogan:** "POWER DONE RIGHT, every single time."
- **Email:** `eelselectricalservice@gmail.com` (set by default in
  `src/lib/site.ts`; override with `NEXT_PUBLIC_CONTACT_EMAIL` if it changes).
  Owner alert emails go to `OWNER_EMAIL`.
- **WhatsApp channel:** <https://whatsapp.com/channel/0029VbAAgVb5a23wjefSkC1k>
  ("EEL ELECTRICAL SERVICE & POWER SOLUTIONS").
- **Emergency line:** `+233 24 722 7789`. The site labels it "call to check
  availability" rather than promising 24/7 cover. If a genuine 24/7 rota is
  staffed, the wording in `src/lib/site.ts` (`emergency`, `hours`) can be
  upgraded.
- **Service areas:** Kasoa, Tema, Kpone, East Legon and wider Greater Accra.
  Confirm dispatch capacity before advertising any area.
- **Service categories:** the six approved categories in
  `src/lib/site.ts` (`serviceGroups`).
- **Credentials and claims:** the site deliberately avoids claims that cannot be
  verified — no "licensed/insured", no job counts, no years of experience, no
  customer testimonials. If the business holds a verified licence, insurance
  policy, or documented review set, add it to `src/lib/site.ts` and the pages.

## Environment variable checklist

Required for production:

- `DATABASE_URL`
- `AUTH_SECRET`
- `ADMIN_USERNAME`, `ADMIN_PASSWORD`
- `NEXT_PUBLIC_SITE_URL`
- `GEMINI_API_KEY`

Payments:

- `PAYSTACK_SECRET_KEY` (live key in Production; test key in Preview/Development)
- `PAYSTACK_ALLOW_TEST_MODE` (only while intentionally testing on Vercel; leave unset/false in normal use)

Owner SMS alerts:

- `ARKESEL_API_KEY`
- `ARKESEL_SENDER_ID` = `EELS`
- `SMS_TO`

Customer email confirmations and owner email alerts:

- `RESEND_API_KEY`
- `EMAIL_FROM` (an address on a verified Resend sending domain)
- `OWNER_EMAIL`

Optional:

- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_UPLOAD_PRESET`
- `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE_NAME`, `WHATSAPP_TEMPLATE_LANGUAGE`, `WHATSAPP_PROVIDER`
- `BUSINESS_OWNER_NAME` (leave blank to keep ownership private)
