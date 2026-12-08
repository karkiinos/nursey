import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { NURSING_SYSTEM } from "./prompts";

// 2-tier Claude routing (matches Sturse's cost-efficient architecture):
// - MODEL_SMART (Sonnet 5.5): NCLEX quizzes, nursing study guides, slide/photo vision extraction
// - MODEL_FAST  (Haiku 5.5):  Ask-My-Notes tutor chat & spaced-repetition flashcards (~20x cheaper)
export const MODEL_SMART = process.env.NURSEY_MODEL || "claude-sonnet-5-5";
export const MODEL_FAST = process.env.NURSEY_FAST_MODEL || "claude-haiku-5-5";
export const MODEL = MODEL_SMART;

export type ModelTier = "smart" | "fast";

export function modelFor(tier: ModelTier) {
  return tier === "fast" ? MODEL_FAST : MODEL_SMART;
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

// Shared request settings. Server-side fallbacks retry automatically if a
// safety classifier misfires on clinical/medical content.
function baseFor(tier: ModelTier) {
  return {
    model: modelFor(tier),
    betas: ["server-side-fallback-2026-07-01"] as Anthropic.Beta.AnthropicBeta[],
    fallbacks: "default" as const,
    system: SYSTEM_BLOCKS,
  };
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
  tier: ModelTier = "smart",
) {
  const stream = client.beta.messages.stream({
    ...baseFor(tier),
    max_tokens: maxTokens,
    output_config: { effort },
    messages: [{ role: "user", content }],
  });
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
  maxTokens = 64000,
  tier: ModelTier = "smart",
): Promise<z.infer<S>> {
  const stream = client.beta.messages.stream({
    ...baseFor(tier),
    max_tokens: maxTokens,
    output_config: { effort, format: betaZodOutputFormat(schema) },
    messages: [{ role: "user", content: [lectureBlock(notes), { type: "text", text: instructions }] }],
  });
  const msg = await stream.finalMessage();
  check(msg);
  return schema.parse(JSON.parse(textOf(msg)));
}

/** Streams long-form text written from the lecture (the full study guide). */
export function streamFromLecture(notes: string, instructions: string, effort: Effort, maxTokens = 32000) {
  return client.beta.messages.stream({
    ...baseFor("smart"),
    max_tokens: maxTokens,
    output_config: { effort },
    messages: [{ role: "user", content: [lectureBlock(notes), { type: "text", text: instructions }] }],
  });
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
