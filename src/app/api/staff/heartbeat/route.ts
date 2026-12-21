import { NextResponse } from "next/server";
import { refreshSession } from "@/lib/auth";
import { isSameOrigin } from "@/lib/security";

export const runtime = "nodejs";

/** Keeps a laptop session open while the person is actually using it. */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return NextResponse.json({ ok: false }, { status: 403 });
  const ok = await refreshSession();
  return NextResponse.json({ ok }, { status: ok ? 200 : 401 });
}
