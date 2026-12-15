import type Anthropic from "@anthropic-ai/sdk";
import { client, baseFor, lectureBlock, errorResponse, meter } from "@/lib/ai";
import { TUTOR_INSTRUCTIONS } from "@/lib/prompts";
import { checkRateLimit, MAX_NOTES_CHARS } from "@/lib/ratelimit";
import { guardAI } from "@/lib/account";

export const maxDuration = 300;

type Turn = { role: "user" | "assistant"; content: string };

// "Ask my notes": a tutor that only answers from the lecture. Streams plain text.
export async function POST(req: Request) {
  const limited = checkRateLimit(req);
  if (limited) return limited;
  const denied = await guardAI("tutor");
  if (denied) return denied;
  try {
    const { notes, messages } = (await req.json()) as { notes: string; messages: Turn[] };
    if (typeof notes !== "string" || !notes.trim() || notes.length > MAX_NOTES_CHARS) {
      return Response.json({ error: "Invalid lecture notes payload." }, { status: 400 });
    }
    if (!Array.isArray(messages) || messages.length === 0) {
      return Response.json({ error: "No chat messages provided." }, { status: 400 });
    }
    const safeMessages = messages.slice(-20).map((m) => ({
      role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
      content: String(m.content || "").slice(0, 4000),
    }));
    const history: Anthropic.Beta.BetaMessageParam[] = safeMessages.map((m, i) =>
      i === 0 && m.role === "user"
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
    const encoder = new TextEncoder();
    const body = new ReadableStream({
      start(controller) {
        stream.on("text", (t) => controller.enqueue(encoder.encode(t)));
        stream.on("end", () => controller.close());
        stream.on("error", (e) => {
          controller.enqueue(encoder.encode(`\n\n[Error: ${e.message}]`));
          controller.close();
        });
      },
      cancel() {
        stream.abort();
      },
    });
    return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  } catch (err) {
    return errorResponse(err);
  }
}
