import { generateJSON, errorResponse } from "@/lib/ai";
import { guideInstructions } from "@/lib/prompts";
import { checkRateLimit, MAX_NOTES_CHARS } from "@/lib/ratelimit";
import { guardAI } from "@/lib/account";
import { GuideSchema } from "@/lib/schemas";

export const maxDuration = 300;

export async function POST(req: Request) {
  const limited = checkRateLimit(req);
  if (limited) return limited;
  const denied = await guardAI("generation");
  if (denied) return denied;
  try {
    const { notes, course } = (await req.json()) as { notes: string; course?: string };
    if (typeof notes !== "string" || !notes.trim() || notes.length > MAX_NOTES_CHARS) {
      return Response.json({ error: "Invalid lecture notes payload." }, { status: 400 });
    }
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
