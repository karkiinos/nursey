import { generateText, errorResponse } from "@/lib/ai";
import { filesToBlocks, ConvertError, type UploadFile } from "@/lib/convert";
import { EXTRACT_INSTRUCTIONS } from "@/lib/prompts";

export const maxDuration = 300;

// Step 1 of every upload: read the files (including text in images and
// photos) and transcribe them into Markdown notes with [Slide N] markers.
export async function POST(req: Request) {
  try {
    const { files, photoStart } = (await req.json()) as { files: UploadFile[]; photoStart?: number };
    const blocks = await filesToBlocks(files, photoStart ?? 1);
    const notes = await generateText([...blocks, { type: "text", text: EXTRACT_INSTRUCTIONS }], "medium");
    const title = notes.match(/^#\s+(.+)$/m)?.[1]?.trim() || "Untitled lecture";
    return Response.json({ notes, title });
  } catch (err) {
    if (err instanceof ConvertError) return Response.json({ error: err.message }, { status: 400 });
    return errorResponse(err);
  }
}
