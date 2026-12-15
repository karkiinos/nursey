import { generateText, errorResponse } from "@/lib/ai";
import { filesToBlocks, ConvertError, type UploadFile } from "@/lib/convert";
import { EXTRACT_INSTRUCTIONS } from "@/lib/prompts";
import { guardAI, refundAI } from "@/lib/account";

export const maxDuration = 300;

export async function POST(req: Request) {
  try {
    const { files, photoStart, part, parts } = (await req.json()) as { files: UploadFile[]; photoStart?: number; part?: number; parts?: number };
    if (!Array.isArray(files) || files.length === 0) {
      return Response.json({ error: "No files were uploaded." }, { status: 400 });
    }
    if (files.length > 15) {
      return Response.json({ error: "Please upload at most 15 files per lecture." }, { status: 400 });
    }
    // The first part of a new lecture uses the lecture quota. Later parts of the same upload, and photos added
    // to an existing lecture, are normal generations (still inside the student's dollar cap).
    const kind = photoStart || Number(part) > 0 ? "generation" : "lecture";
    const partNote =
      Number(parts) > 1 ? `\n\nThis is part ${Number(part) + 1} of ${Number(parts)} of one lecture. Transcribe only this part, and use the page or slide numbers given above.` : "";
    const denied = await guardAI(kind);
    if (denied) return denied;
    let notes: string;
    try {
      const blocks = await filesToBlocks(files, photoStart ?? 1);
      notes = await generateText([...blocks, { type: "text", text: EXTRACT_INSTRUCTIONS + partNote }], "low", 64000, "extract");
    } catch (e) {
      await refundAI(kind); // an unreadable file or a failed AI call never costs the free lecture
      throw e;
    }
    const title = notes.match(/^#\s+(.+)$/m)?.[1]?.trim() || "Untitled lecture";
    return Response.json({ notes, title });
  } catch (err) {
    if (err instanceof ConvertError) return Response.json({ error: err.message }, { status: 400 });
    return errorResponse(err);
  }
}
