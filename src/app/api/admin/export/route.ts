import { NextResponse } from "next/server";
import { alertOwner, audit, hasRecentAuth, sessionWith } from "@/lib/auth";
import { listSubmissions } from "@/lib/db";

export const runtime = "nodejs";

const HEADERS = [
  "ref",
  "type",
  "status",
  "name",
  "phone",
  "email",
  "serviceCategory",
  "service",
  "propertyType",
  "address",
  "city",
  "latitude",
  "longitude",
  "preferredDate",
  "preferredTime",
  "urgency",
  "budget",
  "referral",
  "details",
  "photos",
  "source",
  "createdAt",
];

function csvCell(value: unknown): string {
  let s = value == null ? "" : String(value);
  // Guard against spreadsheet formula injection when the CSV is opened in Excel.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
}

export async function GET(req: Request) {
  const session = await sessionWith("customers", "full");
  if (!session) {
    return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
  }
  // Exporting the customer list needs the password again (blueprint step 6).
  if (!(await hasRecentAuth(session.id))) {
    return NextResponse.redirect(new URL("/admin/confirm?next=/api/admin/export", req.url), 303);
  }

  const rows = await listSubmissions({ limit: 1000 });
  await audit(session, "Customer list exported", `${rows.length} rows`);
  await alertOwner(`${session.name} exported the customer list (${rows.length} rows).`);
  const header = HEADERS.join(",");
  const body = rows
    .map((r) => HEADERS.map((h) => csvCell((r as Record<string, unknown>)[h])).join(","))
    .join("\n");

  const csv = `${header}\n${body}`;
  const stamp = new Date().toISOString().slice(0, 10);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="eels-submissions-${stamp}.csv"`,
    },
  });
}
