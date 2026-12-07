import { generateJSON, errorResponse } from "@/lib/ai";
import { quizInstructions } from "@/lib/prompts";
import { validateQuizBatch } from "@/lib/quality";
import { checkRateLimit, MAX_NOTES_CHARS } from "@/lib/ratelimit";
import { QuizSchema } from "@/lib/schemas";

export const maxDuration = 300;

export async function POST(req: Request) {
  const limited = checkRateLimit(req);
  if (limited) return limited;
  try {
    const body = (await req.json()) as {
      notes: string;
      count: number;
      sataCount: number;
      focus?: string;
      topics?: string[];
      avoidStems?: string[];
    };
    if (typeof body.notes !== "string" || !body.notes.trim() || body.notes.length > MAX_NOTES_CHARS) {
      return Response.json({ error: "Invalid lecture notes payload." }, { status: 400 });
    }
    const count = Math.min(Math.max(body.count || 10, 1), 25);
    const sataCount = Math.min(Math.max(body.sataCount || 0, 0), count);
    const { questions } = await generateJSON(
      QuizSchema,
      body.notes,
      quizInstructions({
        count,
        sataCount,
        focus: typeof body.focus === "string" ? body.focus.slice(0, 200) : undefined,
        topics: Array.isArray(body.topics) ? body.topics.slice(0, 15) : undefined,
        avoidStems: Array.isArray(body.avoidStems) ? body.avoidStems.slice(-120) : [],
      }),
      "high",
      64000,
      "smart",
    );
    const valid = validateQuizBatch(questions, body.notes);
    return Response.json({ questions: valid });
  } catch (err) {
    return errorResponse(err);
  }
}
