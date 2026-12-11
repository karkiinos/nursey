import { streamFromLecture, errorResponse } from "@/lib/ai";
import { classGuideInstructions, fullGuideInstructions } from "@/lib/prompts";
import { checkRateLimit, MAX_NOTES_CHARS } from "@/lib/ratelimit";
import { guardAI } from "@/lib/account";

export const maxDuration = 300;

// Full study guide: streamed as plain Markdown so the student watches it being written.
export async function POST(req: Request) {
  const limited = checkRateLimit(req);
  if (limited) return limited;
  const denied = await guardAI("generation");
  if (denied) return denied;
  try {
    const { notes, course, lectureTitles } = (await req.json()) as { notes: string; course?: string; lectureTitles?: string[] };
    if (typeof notes !== "string" || !notes.trim() || notes.length > MAX_NOTES_CHARS) {
      return Response.json({ error: "Invalid lecture notes payload." }, { status: 400 });
    }
    const courseName = typeof course === "string" ? course.slice(0, 60) : undefined;
    // lectureTitles present = a class guide across every lecture in a folder.
    const instructions = Array.isArray(lectureTitles) && lectureTitles.length
      ? classGuideInstructions(courseName, lectureTitles.slice(0, 40).map((t) => String(t).slice(0, 120)))
      : fullGuideInstructions(courseName);
    const stream = streamFromLecture(notes, instructions, "medium");
    const encoder = new TextEncoder();
    const body = new ReadableStream({
      start(controller) {
        stream.on("text", (t) => controller.enqueue(encoder.encode(t)));
        stream.on("finalMessage", (m) => {
          if (m.stop_reason === "max_tokens") controller.enqueue(encoder.encode("\n\n[[TRUNCATED]]"));
        });
        stream.on("end", () => controller.close());
        stream.on("error", (e) => {
          controller.enqueue(encoder.encode(`\n\n[[ERROR: ${e.message}]]`));
          controller.close();
        });
      },
      cancel() {
        stream.abort();
      },
    });
    return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  } catch (err) {
    return errorResponse(err);
  }
}
