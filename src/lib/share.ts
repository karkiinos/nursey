import { z } from "zod";
import { QuestionSchema, type GenQuestion } from "./schemas";

export interface SharedQuizPayload {
  title: string;
  course: string;
  authorName: string;
  createdAt: number;
  questions: GenQuestion[];
}

/** Encodes a self-contained quiz into a URL-safe base64 string (works without a backend DB). */
export function encodeSharedQuiz(payload: SharedQuizPayload): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// A link is just text anyone can edit, so check every part before showing it. The parts a question can't work
// without (stem, options, right answers) must be valid; the labels are only shown, so links made by older
// versions of Nursely (with other label lists) still open, with an unknown label left blank.
const label = z.string().catch("");
const SharedQuestionSchema = z
  .object({
    type: QuestionSchema.shape.type,
    stem: z.string().min(1),
    options: z
      .array(z.object({ text: z.string(), correct: z.boolean(), rationale: z.string().catch("") }))
      .min(2)
      .max(8), // A–H
    topic: label,
    concept: label,
    tip: label,
    source: label,
    client_need: label,
    cjmm_step: label,
    level: label,
  })
  .refine((q) => q.options.some((o) => o.correct), "needs a right answer")
  .transform((q) => q as unknown as GenQuestion);

const SharedQuizSchema = z.object({
  title: z.string().catch("Shared quiz"),
  course: z.string().catch("Nursing"),
  authorName: z.string().catch("A nursing classmate"),
  createdAt: z.number().catch(0),
  questions: z.array(z.unknown()),
});

export function decodeSharedQuiz(encoded: string): SharedQuizPayload | null {
  try {
    const pad = encoded.length % 4 ? "=".repeat(4 - (encoded.length % 4)) : "";
    const b64 = encoded.replace(/-/g, "+").replace(/_/g, "/") + pad;
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = SharedQuizSchema.safeParse(JSON.parse(new TextDecoder().decode(bytes)));
    if (!parsed.success) return null;
    // Keep the questions that are whole; skip any that are broken.
    const questions = parsed.data.questions.flatMap((q) => {
      const r = SharedQuestionSchema.safeParse(q);
      return r.success ? [r.data] : [];
    });
    if (!questions.length) return null;
    return { ...parsed.data, questions: questions.slice(0, 50) };
  } catch {
    return null;
  }
}
