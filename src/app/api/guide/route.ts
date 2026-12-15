import { generateJSON, errorResponse } from "@/lib/ai";
import { guideInstructions } from "@/lib/prompts";
import { MAX_NOTES_CHARS } from "@/lib/ratelimit";
import { guardAI } from "@/lib/account";
import { GuideSchema } from "@/lib/schemas";

export const maxDuration = 300;

export async function POST(req: Request) {
  try {
    const { notes, course } = ((await req.json().catch(() => null)) ?? {}) as { notes?: unknown; course?: unknown };
    if (typeof notes !== "string" || !notes.trim() || notes.length > MAX_NOTES_CHARS) {
      return Response.json({ error: "Invalid lecture notes payload." }, { status: 400 });
    }
    // Checked after the body, so a bad request never uses up the student's quota.
    const { denied } = await guardAI("generation");
    if (denied) return denied;
    const guide = await generateJSON(
      GuideSchema,
      notes,
      guideInstructions(typeof course === "string" ? course.slice(0, 60) : undefined),
      "medium",
      "guide",
    );
    return Response.json({ guide });
  } catch (err) {
    return errorResponse(err);
  }
}
