import { NextResponse } from "next/server";
import { audit, destroySession, getSession } from "@/lib/auth";
import { isSameOrigin } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ ok: false, message: "Forbidden." }, { status: 403 });
  }
  const session = await getSession();
  if (session) await audit(session, "Signed out");
  await destroySession();
  return NextResponse.json({ ok: true });
}
