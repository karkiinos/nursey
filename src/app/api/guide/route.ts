import { generateJSON, errorResponse } from "@/lib/ai";
import { GUIDE_INSTRUCTIONS } from "@/lib/prompts";
import { checkRateLimit, MAX_NOTES_CHARS } from "@/lib/ratelimit";
import { GuideSchema } from "@/lib/schemas";

export const maxDuration = 300;

export async function POST(req: Request) {
  const limited = checkRateLimit(req);
  if (limited) return limited;
  try {
    const { notes } = (await req.json()) as { notes: string };
    if (typeof notes !== "string" || !notes.trim() || notes.length > MAX_NOTES_CHARS) {
      return Response.json({ error: "Invalid lecture notes payload." }, { status: 400 });
    }
    const guide = await generateJSON(GuideSchema, notes, GUIDE_INSTRUCTIONS, "medium");
    return Response.json({ guide });
  } catch (err) {
    return errorResponse(err);
  }
}
