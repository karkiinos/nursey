/*
 * Runs one lecture file through the same pipeline the app uses (extract -> guide
 * -> quiz -> flashcards) with chosen models, records token usage and dollar cost
 * per step, and saves every output so quality can be compared across models.
 *
 *   npx tsx scripts/eval-lecture.ts <file.pdf> <outDir> [extract=haiku] [guide=haiku] [quiz=haiku] [cards=haiku] [quizEffort=medium] [review=haiku]
 *
 * Set NOTES_FROM=<notes.md> to skip the extract step and reuse earlier notes.
 *
 * Reads ANTHROPIC_API_KEY from .env.local. Each run costs real money (a few cents
 * on Haiku, about a dollar on Sonnet for a 25-page deck).
 */
import fs from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { EXTRACT_INSTRUCTIONS, NURSING_SYSTEM, guideInstructions, quizInstructions, reviewInstructions, FLASHCARD_INSTRUCTIONS } from "../src/lib/prompts";
import { GuideSchema, QuizDraftSchema, FlashcardsSchema, ReviewSchema } from "../src/lib/schemas";
import { applyReviews, validateQuizBatch } from "../src/lib/quality";

const MODELS = { haiku: "claude-haiku-5-5", sonnet: "claude-sonnet-5-5" } as const;
type M = keyof typeof MODELS;
// $ per million tokens: [input, output, cache read]. Cache writes (1h TTL) bill at 2x input.
const PRICE: Record<string, [number, number, number]> = {
  "claude-haiku-5-5": [0.1, 0.5, 0.01],
  "claude-sonnet-5-5": [2, 10, 0.1],
};

for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
}

const [file, outDir, ex = "haiku", gd = "haiku", qz = "haiku", cd = "haiku", quizEffort = "medium", rv = "haiku"] = process.argv.slice(2);
if (!file || !outDir) throw new Error("usage: eval-lecture.ts <file.pdf> <outDir> [extract] [guide] [quiz] [cards] [quizEffort]");
fs.mkdirSync(outDir, { recursive: true });

const client = new Anthropic();
const SYSTEM: Anthropic.Beta.BetaTextBlockParam[] = [
  { type: "text", text: NURSING_SYSTEM, cache_control: { type: "ephemeral", ttl: "1h" } },
];
const costs: { step: string; model: string; seconds: number; usage: Record<string, number>; usd: number }[] = [];

function base(model: string) {
  // Haiku has no server-side refusal fallback; only send it to Sonnet.
  return model.includes("sonnet")
    ? { betas: ["server-side-fallback-2026-07-01"] as Anthropic.Beta.AnthropicBeta[], fallbacks: "default" as const }
    : {};
}

function record(step: string, model: string, t0: number, msg: Anthropic.Beta.BetaMessage) {
  const u = msg.usage;
  const [pin, pout, pread] = PRICE[model];
  const usage = {
    input: u.input_tokens,
    cache_write: u.cache_creation_input_tokens ?? 0,
    cache_read: u.cache_read_input_tokens ?? 0,
    output: u.output_tokens,
  };
  const usd = (usage.input * pin + usage.cache_write * pin * 2 + usage.cache_read * pread + usage.output * pout) / 1e6;
  costs.push({ step, model, seconds: Math.round((Date.now() - t0) / 1000), usage, usd: Math.round(usd * 10000) / 10000 });
  console.log(`${step.padEnd(10)} ${model.padEnd(18)} ${costs.at(-1)!.seconds}s  $${usd.toFixed(4)}  ${JSON.stringify(usage)}`);
  if (msg.stop_reason === "refusal" || msg.stop_reason === "max_tokens") throw new Error(`${step}: stop_reason ${msg.stop_reason}`);
}

const text = (m: Anthropic.Beta.BetaMessage) =>
  m.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("");

async function json<S extends z.ZodType>(step: string, tier: M, schema: S, notes: string, instructions: string, effort: "low" | "medium" | "high", maxTokens = 64000) {
  const model = MODELS[tier];
  const t0 = Date.now();
  const msg = await client.beta.messages
    .stream({
      model,
      ...base(model),
      system: SYSTEM,
      max_tokens: maxTokens,
      output_config: { effort, format: betaZodOutputFormat(schema) },
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: `<lecture_material>\n${notes}\n</lecture_material>`, cache_control: { type: "ephemeral", ttl: "1h" } },
            { type: "text", text: instructions },
          ],
        },
      ],
    })
    .finalMessage();
  record(step, model, t0, msg);
  return schema.parse(JSON.parse(text(msg))) as z.infer<S>;
}

async function main() {
  const notes = process.env.NOTES_FROM ? fs.readFileSync(process.env.NOTES_FROM, "utf8") : await extract();
  fs.writeFileSync(path.join(outDir, "notes.md"), notes);
  await rest(notes);
}

async function extract() {
  const pdf = fs.readFileSync(file).toString("base64");
  const exModel = MODELS[ex as M];
  const t0 = Date.now();
  const exMsg = await client.beta.messages
    .stream({
      model: exModel,
      ...base(exModel),
      system: SYSTEM,
      max_tokens: 64000,
      output_config: { effort: "low" },
      messages: [
        {
          role: "user",
          content: [
            { type: "document", source: { type: "base64", media_type: "application/pdf", data: pdf } },
            { type: "text", text: EXTRACT_INSTRUCTIONS },
          ],
        },
      ],
    })
    .finalMessage();
  record("extract", exModel, t0, exMsg);
  return text(exMsg);
}

async function rest(notes: string) {
  const course = "Fundamentals";
  const [guide, quiz, cards] = await Promise.all([
    json("guide", gd as M, GuideSchema, notes, guideInstructions(course), "medium"),
    json("quiz", qz as M, QuizDraftSchema, notes, quizInstructions({ count: 10, sataCount: 3, course, avoidStems: [] }), quizEffort as "low" | "medium" | "high"),
    json("cards", cd as M, FlashcardsSchema, notes, FLASHCARD_INSTRUCTIONS(15, [], course), "low", 24000),
  ]);
  fs.writeFileSync(path.join(outDir, "guide.json"), JSON.stringify(guide, null, 2));
  fs.writeFileSync(path.join(outDir, "quiz-draft.json"), JSON.stringify(quiz, null, 2));
  let checked = quiz.questions;
  let summary = "no checker";
  if (rv !== "none") {
    const { reviews } = await json("review", rv as M, ReviewSchema, notes, reviewInstructions(quiz.questions), "medium");
    fs.writeFileSync(path.join(outDir, "review.json"), JSON.stringify(reviews, null, 2));
    const r = applyReviews(quiz.questions, reviews);
    checked = r.kept;
    summary = `checker: ${r.passed} passed, ${r.fixed} fixed, ${r.dropped} dropped`;
  }
  const valid = validateQuizBatch(checked, notes);
  fs.writeFileSync(path.join(outDir, "quiz.json"), JSON.stringify({ kept: valid.length, of: quiz.questions.length, summary, questions: valid }, null, 2));
  fs.writeFileSync(path.join(outDir, "cards.json"), JSON.stringify(cards, null, 2));

  const total = costs.reduce((s, c) => s + c.usd, 0);
  fs.writeFileSync(path.join(outDir, "cost.json"), JSON.stringify({ total_usd: Math.round(total * 10000) / 10000, steps: costs }, null, 2));
  console.log(`TOTAL $${total.toFixed(4)}  quiz kept ${valid.length}/${quiz.questions.length}  (${summary})`);
}

main().catch((e) => {
  console.error(e?.message || e);
  process.exit(1);
});
