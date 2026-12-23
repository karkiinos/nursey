import { generateJSON, errorResponse } from "@/lib/ai";
import { FLASHCARD_INSTRUCTIONS } from "@/lib/prompts";
import { MAX_NOTES_CHARS } from "@/lib/ratelimit";
import { guardAI } from "@/lib/account";
import { FlashcardsSchema } from "@/lib/schemas";

export const maxDuration = 300;

export async function POST(req: Request) {
  try {
    const { notes, count, avoid, course } = ((await req.json().catch(() => null)) ?? {}) as {
      notes?: unknown;
      count?: unknown;
      avoid?: unknown;
      course?: unknown;
    };
    if (typeof notes !== "string" || !notes.trim() || notes.length > MAX_NOTES_CHARS) {
      return Response.json({ error: "Invalid lecture notes payload." }, { status: 400 });
    }
    // Checked after the body, so a bad request never uses up the student's quota.
    // Free gets the lecture's first deck. A long avoid list means that deck exists and this is an extra one.
    const { denied } = await guardAI("generation", undefined, Array.isArray(avoid) && avoid.length >= 20);
    if (denied) return denied;
    const n = typeof count === "number" && Number.isFinite(count) ? count : 25;
    const { cards } = await generateJSON(
      FlashcardsSchema,
      notes,
      FLASHCARD_INSTRUCTIONS(
        Math.min(Math.max(Math.round(n), 1), 60),
        // Every item is capped, not just the list, so the prompt can't be padded past MAX_NOTES_CHARS.
        Array.isArray(avoid) ? avoid.filter((s): s is string => typeof s === "string").slice(0, 200).map((s) => s.slice(0, 150)) : [],
        typeof course === "string" ? course.slice(0, 60) : undefined,
      ),
      "low",
      "cards",
      24000,
    );
    return Response.json({ cards });
  } catch (err) {
    return errorResponse(err);
  }
}
