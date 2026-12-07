import { generateJSON, errorResponse } from "@/lib/ai";
import { GUIDE_INSTRUCTIONS } from "@/lib/prompts";
import { GuideSchema } from "@/lib/schemas";

export const maxDuration = 300;

export async function POST(req: Request) {
  try {
    const { notes } = (await req.json()) as { notes: string };
    const guide = await generateJSON(GuideSchema, notes, GUIDE_INSTRUCTIONS, "medium");
    return Response.json({ guide });
  } catch (err) {
    return errorResponse(err);
  }
}
