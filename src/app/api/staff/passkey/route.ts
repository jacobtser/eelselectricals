import { NextResponse } from "next/server";
import type { AuthenticationResponseJSON, RegistrationResponseJSON } from "@simplewebauthn/server";
import { audit, getSession } from "@/lib/auth";
import {
  finishLogin,
  finishRegistration,
  loginOptions,
  registrationOptions,
} from "@/lib/staff/passkeys";
import { removePasskeys } from "@/lib/staff/store";
import { fail, readJson, str } from "@/lib/staff/http";
import { DATABASE_UNAVAILABLE_MESSAGE, isDatabaseUnavailable } from "@/lib/db";

export const runtime = "nodejs";

/**
 * One endpoint, four steps:
 *   { step: "login-options" }             → challenge for the sign-in screen
 *   { step: "login", response }           → signs in
 *   { step: "register-options" }          → challenge to add a passkey (signed in)
 *   { step: "register", response }        → saves the passkey (signed in)
 *   { step: "remove", id }                → removes one of your passkeys
 */
export async function POST(req: Request) {
  try {
    return await handle(req);
  } catch (err) {
    if (!isDatabaseUnavailable(err)) throw err;
    console.error("[passkey] database unavailable", err);
    return fail(DATABASE_UNAVAILABLE_MESSAGE, 503);
  }
}

async function handle(req: Request) {
  const parsed = await readJson(req);
  if (!parsed.ok) return parsed.res;
  const step = str(parsed.body.step, 30);

  if (step === "login-options") {
    return NextResponse.json({ ok: true, options: await loginOptions() });
  }
  if (step === "login") {
    const result = await finishLogin(parsed.body.response as AuthenticationResponseJSON);
    if (!result.ok) return fail(result.message, result.status);
    return NextResponse.json({ ok: true, next: result.next });
  }

  const session = await getSession();
  if (!session) return fail("Please sign in first.", 401);

  if (step === "register-options") {
    return NextResponse.json({ ok: true, options: await registrationOptions(session) });
  }
  if (step === "register") {
    const result = await finishRegistration(session, parsed.body.response as RegistrationResponseJSON);
    if (!result.ok) return fail(result.message, 422);
    return NextResponse.json({ ok: true });
  }
  if (step === "remove") {
    const id = str(parsed.body.id, 400);
    if (!id) return fail("Missing passkey.", 422);
    await removePasskeys(session.id, id);
    await audit(session, "Passkey removed");
    return NextResponse.json({ ok: true });
  }
  return fail("Unknown step.", 400);
}
