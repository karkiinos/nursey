import { generateJSON, errorResponse } from "@/lib/ai";
import { quizInstructions, reviewInstructions } from "@/lib/prompts";
import { applyReviews, validateQuizBatch } from "@/lib/quality";
import { MAX_NOTES_CHARS } from "@/lib/ratelimit";
import { guardAI } from "@/lib/account";
import { QuizDraftSchema, ReviewSchema, type Coverage, type QuestionDraft } from "@/lib/schemas";

export const maxDuration = 300;

const num = (x: unknown, fallback: number) => (typeof x === "number" && Number.isFinite(x) ? Math.round(x) : fallback);
/** Strings only, at most `max` of them, each cut to `len` characters, so the prompt can't be padded past MAX_NOTES_CHARS. */
const strings = (x: unknown, max: number, len: number, fromEnd = false) => {
  if (!Array.isArray(x)) return [];
  const s = x.filter((v): v is string => typeof v === "string");
  return (fromEnd ? s.slice(-max) : s.slice(0, max)).map((v) => v.slice(0, len));
};

export async function POST(req: Request) {
  try {
    const body = ((await req.json().catch(() => null)) ?? {}) as {
      notes?: unknown;
      count?: unknown;
      sataCount?: unknown;
      focus?: unknown;
      topics?: unknown;
      avoidStems?: unknown;
      course?: unknown;
      coverage?: unknown;
      onlySources?: unknown;
      studentNotes?: unknown;
      fromNotes?: unknown;
    };
    const notes = body.notes;
    if (typeof notes !== "string" || !notes.trim() || notes.length > MAX_NOTES_CHARS) {
      return Response.json({ error: "Invalid lecture notes payload." }, { status: 400 });
    }
    // Checked after the body, so a bad request never uses up the student's quota.
    // Quizzes aimed at chosen topics, a typed focus or her own notes are Pro only.
    const topics = strings(body.topics, 15, 80);
    const focus = typeof body.focus === "string" ? body.focus.trim().slice(0, 200) : "";
    const { denied } = await guardAI("generation", undefined, topics.length > 0 || !!focus || body.fromNotes === true);
    if (denied) return denied;
    const count = Math.min(Math.max(num(body.count, 10), 1), 25);
    const sataCount = Math.min(Math.max(num(body.sataCount, 0), 0), count);
    const studentNotes = typeof body.studentNotes === "string" ? body.studentNotes.trim().slice(0, 4000) : "";
    const { questions } = await generateJSON(
      QuizDraftSchema,
      notes,
      quizInstructions({
        count,
        sataCount,
        focus: focus || undefined,
        topics: topics.length ? topics : undefined,
        avoidStems: strings(body.avoidStems, 120, 300, true),
        course: typeof body.course === "string" ? body.course.slice(0, 60) : undefined,
        coverage: cleanCoverage(body.coverage),
        onlySources: strings(body.onlySources, 300, 20),
        studentNotes,
        fromNotes: body.fromNotes === true && !!studentNotes,
      }),
      "medium",
      "quiz",
      64000,
    );
    const checked = await checkQuestions(notes, questions);
    const valid = validateQuizBatch(checked, notes);
    return Response.json({ questions: valid });
  } catch (err) {
    return errorResponse(err);
  }
}

// The checker: a separate model call grades every question and repairs or
// drops the ones that fail. If the checker itself errors, the student still
// gets the writer's questions (the code filter in quality.ts still runs).
async function checkQuestions(notes: string, questions: QuestionDraft[]): Promise<QuestionDraft[]> {
  if (!questions.length) return questions;
  try {
    const { reviews } = await generateJSON(ReviewSchema, notes, reviewInstructions(questions), "medium", "review", 64000);
    const result = applyReviews(questions, reviews);
    console.info(`quiz checker: ${result.passed} passed, ${result.fixed} fixed, ${result.dropped} dropped`);
    return result.kept;
  } catch (err) {
    console.error("quiz checker failed; returning unchecked questions", err);
    return questions;
  }
}

function cleanCoverage(c: unknown): Coverage | undefined {
  if (!c || typeof c !== "object") return undefined;
  const v = c as Partial<Coverage>;
  const str = (x: unknown, n: number) => String(x ?? "").slice(0, n);
  return {
    topics: Array.isArray(v.topics)
      ? v.topics.slice(0, 15).map((t) => ({ name: str(t?.name, 80), count: Number(t?.count) || 0 }))
      : [],
    untouchedSources: Array.isArray(v.untouchedSources) ? v.untouchedSources.slice(0, 40).map((x) => str(x, 20)) : [],
    testedFacts: Array.isArray(v.testedFacts) ? v.testedFacts.slice(-80).map((x) => str(x, 200)) : [],
  };
}
