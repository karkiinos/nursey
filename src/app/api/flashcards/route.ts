import { generateJSON, errorResponse } from "@/lib/ai";
import { FLASHCARD_INSTRUCTIONS } from "@/lib/prompts";
import { FlashcardsSchema } from "@/lib/schemas";

export const maxDuration = 300;

export async function POST(req: Request) {
  try {
    const { notes, count, avoid } = (await req.json()) as { notes: string; count?: number; avoid?: string[] };
    const { cards } = await generateJSON(
      FlashcardsSchema,
      notes,
      FLASHCARD_INSTRUCTIONS(Math.min(count || 25, 60), avoid || []),
      "low",
      16000,
      "fast",
    );
    return Response.json({ cards });
  } catch (err) {
    return errorResponse(err);
  }
}
