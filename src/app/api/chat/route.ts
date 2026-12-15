import type Anthropic from "@anthropic-ai/sdk";
import { client, baseFor, lectureBlock, errorResponse, meter, streamResponse } from "@/lib/ai";
import { TUTOR_INSTRUCTIONS } from "@/lib/prompts";
import { MAX_NOTES_CHARS } from "@/lib/ratelimit";
import { guardAI } from "@/lib/account";

export const maxDuration = 300;

type Turn = { role: "user" | "assistant"; content: string };

// "Ask my notes": a tutor that only answers from the lecture. Streams plain text.
export async function POST(req: Request) {
  try {
    const { notes, messages } = ((await req.json().catch(() => null)) ?? {}) as { notes?: unknown; messages?: unknown };
    if (typeof notes !== "string" || !notes.trim() || notes.length > MAX_NOTES_CHARS) {
      return Response.json({ error: "Invalid lecture notes payload." }, { status: 400 });
    }
    if (!Array.isArray(messages) || messages.length === 0) {
      return Response.json({ error: "No chat messages provided." }, { status: 400 });
    }
    let turns: Turn[] = messages.slice(-20).map((m) => ({
      role: m?.role === "assistant" ? ("assistant" as const) : ("user" as const),
      content: String(m?.content || "").slice(0, 4000),
    }));
    // The lecture and the tutor rules ride on the first student turn, so the chat must start with one
    // (otherwise the model would answer with no lecture and no rules) and end with the student's question.
    while (turns.length && turns[0].role !== "user") turns = turns.slice(1);
    if (!turns.length || turns[turns.length - 1].role !== "user" || !turns[turns.length - 1].content.trim()) {
      return Response.json({ error: "No question to answer." }, { status: 400 });
    }
    // Checked after the body, so a bad request never uses up a tutor question.
    const { denied } = await guardAI("tutor");
    if (denied) return denied;
    const history: Anthropic.Beta.BetaMessageParam[] = turns.map((m, i) =>
      i === 0
        ? {
            role: "user",
            content: [lectureBlock(notes), { type: "text", text: TUTOR_INSTRUCTIONS }, { type: "text", text: m.content }],
          }
        : { role: m.role, content: m.content },
    );
    const stream = meter(
      client.beta.messages.stream({
        ...baseFor("chat"),
        max_tokens: 16000,
        output_config: { effort: "low" },
        messages: history,
      }),
    );
    return streamResponse(stream, { error: (m) => `\n\n[Error: ${m}]` });
  } catch (err) {
    return errorResponse(err);
  }
}
