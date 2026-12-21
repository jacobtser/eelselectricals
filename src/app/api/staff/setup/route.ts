import { NextResponse } from "next/server";
import { createFirstOwner } from "@/lib/staff/team";
import { fail, readJson, str } from "@/lib/staff/http";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const parsed = await readJson(req);
  if (!parsed.ok) return parsed.res;
  const b = parsed.body;
  const result = await createFirstOwner({
    name: str(b.name, 80),
    email: str(b.email, 254),
    phone: str(b.phone, 30),
    password: str(b.password, 200),
  });
  if (!result.ok) return fail(result.message, result.status);
  return NextResponse.json({ ok: true, next: result.next });
}
