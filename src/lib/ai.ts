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
  const save = async () => {
    const msg = await stream.finalMessage().catch(() => null);
    const user = await who;
    if (msg && user) await recordAICost(user.uid, costMicros(msg.model, msg.usage));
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
    message = "The Anthropic API key is missing or invalid. Set ANTHROPIC_API_KEY in .env.local and restart.";
    status = 401;
  } else if (err instanceof Anthropic.RateLimitError) {
    message = "Too many requests right now. Wait a minute and try again.";
    status = 429;
  } else if (err instanceof Anthropic.APIError && /credit balance/i.test(err.message)) {
    message = "The AI account is out of credit. Add credit at console.anthropic.com, then tap Retry.";
    status = 402;
  } else if (err instanceof Anthropic.BadRequestError) {
    message = `The AI couldn't process this: ${err.message}`;
    status = 400;
  } else if (err instanceof Anthropic.APIError) {
    message = `AI service error (${err.status}). Please try again.`;
    status = 502;
  } else if (err instanceof Error && /credential|api key|apiKey|auth/i.test(err.message)) {
    message = "No Anthropic API key found. Set ANTHROPIC_API_KEY in .env.local and restart.";
    status = 401;
  }
  return Response.json({ error: message }, { status });
}
