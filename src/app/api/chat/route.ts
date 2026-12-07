import type Anthropic from "@anthropic-ai/sdk";
import { client, MODEL_FAST, SYSTEM_BLOCKS, lectureBlock, errorResponse } from "@/lib/ai";
import { TUTOR_INSTRUCTIONS } from "@/lib/prompts";

export const maxDuration = 300;

type Turn = { role: "user" | "assistant"; content: string };

// "Ask my notes": a tutor that only answers from the lecture. Streams plain text.
export async function POST(req: Request) {
  try {
    const { notes, messages } = (await req.json()) as { notes: string; messages: Turn[] };
    const history: Anthropic.Beta.BetaMessageParam[] = messages.map((m, i) =>
      i === 0 && m.role === "user"
        ? {
            role: "user",
            content: [lectureBlock(notes), { type: "text", text: TUTOR_INSTRUCTIONS }, { type: "text", text: m.content }],
          }
        : { role: m.role, content: m.content },
    );
    const stream = client.beta.messages.stream({
      model: MODEL_FAST,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM_BLOCKS,
      output_config: { effort: "low" },
      messages: history,
    });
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
