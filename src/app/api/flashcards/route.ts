import { generateJSON, errorResponse } from "@/lib/ai";
import { FLASHCARD_INSTRUCTIONS } from "@/lib/prompts";
import { checkRateLimit, MAX_NOTES_CHARS } from "@/lib/ratelimit";
import { FlashcardsSchema } from "@/lib/schemas";

export const maxDuration = 300;

export async function POST(req: Request) {
  const limited = checkRateLimit(req);
  if (limited) return limited;
  try {
    const { notes, count, avoid, course } = (await req.json()) as {
      notes: string;
      count?: number;
      avoid?: string[];
      course?: string;
    };
    if (typeof notes !== "string" || !notes.trim() || notes.length > MAX_NOTES_CHARS) {
      return Response.json({ error: "Invalid lecture notes payload." }, { status: 400 });
    }
    const { cards } = await generateJSON(
      FlashcardsSchema,
      notes,
      FLASHCARD_INSTRUCTIONS(
        Math.min(Math.max(count || 25, 1), 60),
        Array.isArray(avoid) ? avoid.slice(0, 200) : [],
        typeof course === "string" ? course.slice(0, 60) : undefined,
      ),
      // Smart tier: the fast model wrote the "What is X? / Low X" cards students called generic.
      "low",
      24000,
      "smart",
    );
    return Response.json({ cards });
  } catch (err) {
    return errorResponse(err);
  }
}
