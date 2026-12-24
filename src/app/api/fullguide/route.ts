import { streamFromLecture, errorResponse, streamResponse } from "@/lib/ai";
import { classGuideInstructions, fullGuideInstructions, storyInstructions } from "@/lib/prompts";
import { MAX_NOTES_CHARS } from "@/lib/ratelimit";
import { guardAI } from "@/lib/account";

export const maxDuration = 300;

// Full study guide, class guide or lecture story: streamed as plain Markdown so the student watches it being written.
export async function POST(req: Request) {
  try {
    const { notes, course, lectureTitles, style } = ((await req.json().catch(() => null)) ?? {}) as {
      notes?: unknown;
      course?: unknown;
      lectureTitles?: unknown;
      style?: unknown;
    };
    if (typeof notes !== "string" || !notes.trim() || notes.length > MAX_NOTES_CHARS) {
      return Response.json({ error: "Invalid lecture notes payload." }, { status: 400 });
    }
    // Checked after the body, so a bad request never uses up the student's quota.
    // lectureTitles present = a class guide across every lecture in a folder, which is Pro only.
    const isClassGuide = Array.isArray(lectureTitles) && lectureTitles.length > 0;
    const { denied } = await guardAI("generation", undefined, isClassGuide);
    if (denied) return denied;
    const courseName = typeof course === "string" ? course.slice(0, 60) : undefined;
    const instructions = isClassGuide
      ? classGuideInstructions(courseName, lectureTitles.slice(0, 40).map((t) => String(t).slice(0, 120)))
      : style === "story"
        ? storyInstructions(courseName)
        : fullGuideInstructions(courseName);
    const stream = streamFromLecture(notes, instructions, "medium");
    return streamResponse(stream, { truncated: "\n\n[[TRUNCATED]]", error: (m) => `\n\n[[ERROR: ${m}]]` });
  } catch (err) {
    return errorResponse(err);
  }
}
