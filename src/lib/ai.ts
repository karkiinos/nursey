import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import type { BetaMessageStream } from "@anthropic-ai/sdk/lib/BetaMessageStream";
import { NURSING_SYSTEM } from "./prompts";
import { currentUser, recordAICost } from "./account";
import { costMicros } from "./aiCost";
import { after } from "next/server";

// Model routing, one setting per step. Everything defaults to Haiku 5.5: tested on a
// real 25-page lecture (End of Life Care, Dec 2026) it matched Sonnet 5.5 on study
// guide and quiz quality at about 1/15th of the cost (~$0.03 vs ~$0.52 per lecture).
// Any step can be moved to Sonnet with an env var, e.g. NURSELY_MODEL_QUIZ=claude-sonnet-5-5.
// scripts/eval-lecture.ts re-runs that comparison on any lecture file.
const HAIKU = "claude-haiku-5-5";
export type Task = "extract" | "guide" | "fullguide" | "quiz" | "review" | "cards" | "chat";

const ENV: Record<Task, string | undefined> = {
  extract: process.env.NURSELY_MODEL_EXTRACT,
  guide: process.env.NURSELY_MODEL_GUIDE,
  fullguide: process.env.NURSELY_MODEL_FULLGUIDE,
  quiz: process.env.NURSELY_MODEL_QUIZ,
  review: process.env.NURSELY_MODEL_REVIEW,
  cards: process.env.NURSELY_MODEL_CARDS,
  chat: process.env.NURSELY_MODEL_CHAT,
};

export function modelFor(task: Task) {
  return ENV[task] || process.env.NURSELY_MODEL || HAIKU;
}

// Reads ANTHROPIC_API_KEY from .env.local / environment.
export const client = new Anthropic();

type Block = Anthropic.Beta.BetaContentBlockParam;
type Effort = "low" | "medium" | "high" | "xhigh" | "max";

// The lecture goes first and is marked for 1-hour caching, so the guide, quiz,
// flashcard and tutor calls for the same lecture reuse it at 5-10% of base input cost.
export function lectureBlock(notes: string): Anthropic.Beta.BetaTextBlockParam {
  return {
    type: "text",
    text: `<lecture_material>\n${notes}\n</lecture_material>`,
    cache_control: { type: "ephemeral", ttl: "1h" },
  };
}

export const SYSTEM_BLOCKS: Anthropic.Beta.BetaTextBlockParam[] = [
  {
    type: "text",
    text: NURSING_SYSTEM,
    cache_control: { type: "ephemeral", ttl: "1h" },
  },
];

// Shared request settings. On Sonnet/Opus, server-side fallbacks retry automatically if
// a safety classifier misfires on clinical/medical content. Haiku has no server-side
// fallback, so it is sent without one.
export function baseFor(task: Task) {
  const model = modelFor(task);
  const fallback = /sonnet|opus/.test(model)
    ? { betas: ["server-side-fallback-2026-07-01"] as Anthropic.Beta.AnthropicBeta[], fallbacks: "default" as const }
    : {};
  return { model, ...fallback, system: SYSTEM_BLOCKS };
}


/**
 * Adds this call's real cost to the signed-in student's monthly total once Claude finishes.
 * Every Claude call goes through here, which is what makes the monthly dollar cap in account.ts hold.
 * The student is looked up straight away, while the request's login cookie can still be read.
 * after() keeps the server alive until the cost is saved: on Vercel a function is frozen as soon as
 * its response is sent, so a plain "save it later" would silently never happen.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any parsed-output type is fine here
export function meter<S extends BetaMessageStream<any>>(stream: S): S {
  const who = currentUser().catch(() => null);
  let streamedChars = 0;
  stream.on("text", (delta: string) => {
    streamedChars += delta.length;
  });
  const save = async () => {
    const msg = await stream.finalMessage().catch(() => null);
    const user = await who;
    if (!user) return;
    if (msg) {
      await recordAICost(user.uid, costMicros(msg.model, msg.usage));
      return;
    }
    // Cancelled or failed partway (e.g. the student closed the tab mid-answer). Anthropic still bills what it
    // read and wrote, so charge the input from the start of the stream plus an estimate of the output sent
    // (about 3 characters per token, which errs on the high side). Without this, cancelling a stream just
    // before it ends would never count toward the cap.
    const snap = stream.currentMessage;
    if (!snap) return;
    const output = Math.max(snap.usage?.output_tokens ?? 0, Math.ceil(streamedChars / 3));
    await recordAICost(user.uid, costMicros(snap.model, { ...snap.usage, output_tokens: output }));
  };
  try {
    after(save);
  } catch {
    // Not inside a web request (e.g. a local script): just save in the background.
    void save();
  }
  return stream;
}

export class AIError extends Error {}

/** What a student sees when a streamed answer breaks off. The real error goes to the server log only. */
function streamErrorText(err: unknown) {
  console.error("AI stream failed", err);
  if (err instanceof Anthropic.RateLimitError) return "Too many requests right now. Wait a minute and try again.";
  return "The AI stopped partway. Please try again.";
}

/**
 * Sends a Claude stream to the browser as plain text. If the student leaves partway, the Claude call is stopped.
 * Everything goes through write/close below because the SDK still fires "end" after a cancel or an error, and
 * touching a closed response throws an unhandled error that can take the whole server process down.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any parsed-output type is fine here
export function streamResponse(stream: BetaMessageStream<any>, opts: { truncated?: string; error: (message: string) => string }) {
  const encoder = new TextEncoder();
  let open = true;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const write = (text: string) => {
        if (open) controller.enqueue(encoder.encode(text));
      };
      const close = () => {
        if (!open) return;
        open = false;
        controller.close();
      };
      stream.on("text", write);
      stream.on("finalMessage", (m) => {
        if (opts.truncated && m.stop_reason === "max_tokens") write(opts.truncated);
      });
      stream.on("error", (e) => {
        write(opts.error(streamErrorText(e)));
        close();
      });
      stream.on("end", close);
    },
    cancel() {
      open = false;
      stream.abort();
    },
  });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

function check(msg: Anthropic.Beta.BetaMessage) {
  if (msg.stop_reason === "refusal") {
    throw new AIError("The AI declined this request. Try again, or try a different file.");
  }
  if (msg.stop_reason === "max_tokens") {
    throw new AIError("The output was too long and got cut off. Try fewer questions or a shorter file.");
  }
}

function textOf(msg: Anthropic.Beta.BetaMessage) {
  return msg.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
}

/** Free-form text output (used for transcribing the uploaded lecture & photos). */
export async function generateText(
  content: Block[],
  effort: Effort,
  maxTokens = 64000,
  task: Task = "extract",
) {
  const stream = meter(
    client.beta.messages.stream({
      ...baseFor(task),
      max_tokens: maxTokens,
      output_config: { effort },
      messages: [{ role: "user", content }],
    }),
  );
  const msg = await stream.finalMessage();
  check(msg);
  return textOf(msg);
}

/** JSON output validated against a zod schema (guide, quiz, flashcards). */
export async function generateJSON<S extends z.ZodType>(
  schema: S,
  notes: string,
  instructions: string,
  effort: Effort,
  task: Task,
  maxTokens = 64000,
): Promise<z.infer<S>> {
  const stream = meter(
    client.beta.messages.stream({
      ...baseFor(task),
      max_tokens: maxTokens,
      output_config: { effort, format: betaZodOutputFormat(schema) },
      messages: [{ role: "user", content: [lectureBlock(notes), { type: "text", text: instructions }] }],
    }),
  );
  const msg = await stream.finalMessage();
  check(msg);
  return schema.parse(JSON.parse(textOf(msg)));
}

/** Streams long-form text written from the lecture (the full study guide). */
export function streamFromLecture(notes: string, instructions: string, effort: Effort, maxTokens = 32000) {
  return meter(
    client.beta.messages.stream({
      ...baseFor("fullguide"),
      max_tokens: maxTokens,
      output_config: { effort },
      messages: [{ role: "user", content: [lectureBlock(notes), { type: "text", text: instructions }] }],
    }),
  );
}

export function errorResponse(err: unknown) {
  console.error(err);
  let message = "Something went wrong. Please try again.";
  let status = 500;
  if (err instanceof AIError) {
    message = err.message;
    status = 422;
  } else if (err instanceof Anthropic.AuthenticationError) {
    message = "Nursely is having a problem on our side. Please try again later.";
    status = 401;
  } else if (err instanceof Anthropic.RateLimitError) {
    message = "Too many requests right now. Wait a minute and try again.";
    status = 429;
  } else if (err instanceof Anthropic.APIError && /credit balance/i.test(err.message)) {
    message = "Nursely is having a problem on our side. Please try again later.";
    status = 402;
  } else if (err instanceof Anthropic.BadRequestError) {
    message = "That didn't work. If you uploaded a file, save it as a new PDF and try again.";
    status = 400;
  } else if (err instanceof Anthropic.APIError) {
    message = `AI service error (${err.status}). Please try again.`;
    status = 502;
  } else if (err instanceof Error && /credential|api key|apiKey|auth/i.test(err.message)) {
    message = "Nursely is having a problem on our side. Please try again later.";
    status = 401;
  }
  return Response.json({ error: message }, { status });
}
