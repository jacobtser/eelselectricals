import { NextResponse } from "next/server";
import { askAssistant, guardrailReply, localFallbackReply } from "@/lib/assistant";
import { alertOwner, audit } from "@/lib/auth";
import { recordKnowledgeGap } from "@/lib/db";
import { loadKnowledge } from "@/lib/knowledge";
import { assistantRequestSchema, firstError } from "@/lib/validation";

export const runtime = "nodejs";
export const maxDuration = 45;

const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 30;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > MAX_PER_WINDOW;
}

/* One owner alert per visitor per 15 minutes for emergency chats. */
const alerted = new Map<string, number>();
function emergencyAlerted(ip: string): boolean {
  const now = Date.now();
  const last = alerted.get(ip);
  if (last && now - last < 15 * 60_000) return true;
  alerted.set(ip, now);
  if (alerted.size > 2000) alerted.clear();
  return false;
}

const ruleAlerts = new Map<string, number>();
function ruleAlerted(ip: string): boolean {
  const now = Date.now();
  const last = ruleAlerts.get(ip);
  if (last && now - last < 15 * 60_000) return true;
  ruleAlerts.set(ip, now);
  if (ruleAlerts.size > 2000) ruleAlerts.clear();
  return false;
}

export async function POST(req: Request) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  if (rateLimited(ip)) {
    return NextResponse.json(
      {
        ok: false,
        message:
          "You've sent a lot of messages. Please wait a few minutes, or continue on WhatsApp.",
      },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid request." }, { status: 400 });
  }

  const parsed = assistantRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, message: firstError(parsed.error.issues) },
      { status: 422 },
    );
  }

  // Emergencies and staff-access questions never reach the AI model.
  const guard = guardrailReply(parsed.data.messages);
  if (guard) {
    if (guard.mode === "emergency" && !emergencyAlerted(ip)) {
      const said = [...parsed.data.messages].reverse().find((m) => m.role === "user")?.content ?? "";
      await alertOwner(`EELS website chat: possible electrical emergency. Customer wrote: "${said.slice(0, 300)}" (page ${parsed.data.page ?? "unknown"}). They were told to call 112 if needed and the emergency line.`).catch(() => {});
    }
    // Attempts to change the assistant's rules are logged and staff are told
    // (blueprint guardrail), at most once per visitor per 15 minutes.
    if (guard.mode === "rules" && !ruleAlerted(ip)) {
      const said = [...parsed.data.messages].reverse().find((m) => m.role === "user")?.content ?? "";
      await audit(null, "Assistant: rule-change attempt", said.slice(0, 300)).catch(() => {});
      await alertOwner(`EELS website chat: someone tried to change the assistant's rules: "${said.slice(0, 200)}"`).catch(() => {});
    }
    return NextResponse.json({ ok: true, reply: guard.reply, mode: guard.mode });
  }

  const knowledge = await loadKnowledge();
  const result = await askAssistant(parsed.data.messages, parsed.data.page, knowledge);

  if (!result.ok) {
    const fallback = localFallbackReply(parsed.data.messages, knowledge);
    if (fallback) {
      if (!fallback.matched) {
        const question =
          [...parsed.data.messages]
            .reverse()
            .find((message) => message.role === "user")?.content ?? "";
        if (question) {
          await recordKnowledgeGap(question).catch((error) => {
            console.error("[assistant] could not record knowledge gap", error);
          });
        }
      }
      return NextResponse.json({ ok: true, reply: fallback.reply });
    }
    return NextResponse.json(
      { ok: false, message: result.message },
      { status: result.status },
    );
  }

  return NextResponse.json({ ok: true, reply: result.reply });
}
