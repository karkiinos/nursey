import { generateJSON, errorResponse } from "@/lib/ai";
import { quizInstructions } from "@/lib/prompts";
import { validateQuizBatch } from "@/lib/quality";
import { QuizSchema } from "@/lib/schemas";

export const maxDuration = 300;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      notes: string;
      count: number;
      sataCount: number;
      focus?: string;
      topics?: string[];
      avoidStems?: string[];
    };
    const count = Math.min(Math.max(body.count || 10, 1), 25);
    const sataCount = Math.min(Math.max(body.sataCount || 0, 0), count);
    const { questions } = await generateJSON(
      QuizSchema,
      body.notes,
      quizInstructions({ count, sataCount, focus: body.focus, topics: body.topics, avoidStems: body.avoidStems || [] }),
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
