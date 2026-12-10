import { generateJSON, errorResponse } from "@/lib/ai";
import { quizInstructions, reviewInstructions } from "@/lib/prompts";
import { applyReviews, validateQuizBatch } from "@/lib/quality";
import { checkRateLimit, MAX_NOTES_CHARS } from "@/lib/ratelimit";
import { guardAI } from "@/lib/account";
import { QuizDraftSchema, ReviewSchema, type Coverage, type QuestionDraft } from "@/lib/schemas";

export const maxDuration = 300;

export async function POST(req: Request) {
  const limited = checkRateLimit(req);
  if (limited) return limited;
  const denied = await guardAI("generation");
  if (denied) return denied;
  try {
    const body = (await req.json()) as {
      notes: string;
      count: number;
      sataCount: number;
      focus?: string;
      topics?: string[];
      avoidStems?: string[];
      course?: string;
      coverage?: Coverage;
    };
    if (typeof body.notes !== "string" || !body.notes.trim() || body.notes.length > MAX_NOTES_CHARS) {
      return Response.json({ error: "Invalid lecture notes payload." }, { status: 400 });
    }
    const count = Math.min(Math.max(body.count || 10, 1), 25);
    const sataCount = Math.min(Math.max(body.sataCount || 0, 0), count);
    const { questions } = await generateJSON(
      QuizDraftSchema,
      body.notes,
      quizInstructions({
        count,
        sataCount,
        focus: typeof body.focus === "string" ? body.focus.slice(0, 200) : undefined,
        topics: Array.isArray(body.topics) ? body.topics.slice(0, 15) : undefined,
        avoidStems: Array.isArray(body.avoidStems) ? body.avoidStems.slice(-120) : [],
        course: typeof body.course === "string" ? body.course.slice(0, 60) : undefined,
        coverage: cleanCoverage(body.coverage),
      }),
      "medium",
      "quiz",
      64000,
    );
    const checked = await checkQuestions(body.notes, questions);
    const valid = validateQuizBatch(checked, body.notes);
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
