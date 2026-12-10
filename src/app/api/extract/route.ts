import { generateText, errorResponse } from "@/lib/ai";
import { filesToBlocks, ConvertError, type UploadFile } from "@/lib/convert";
import { EXTRACT_INSTRUCTIONS } from "@/lib/prompts";
import { checkRateLimit } from "@/lib/ratelimit";
import { guardAI, refundAI } from "@/lib/account";

export const maxDuration = 300;

export async function POST(req: Request) {
  const limited = checkRateLimit(req);
  if (limited) return limited;
  try {
    const { files, photoStart } = (await req.json()) as { files: UploadFile[]; photoStart?: number };
    if (!Array.isArray(files) || files.length === 0) {
      return Response.json({ error: "No files were uploaded." }, { status: 400 });
    }
    if (files.length > 15) {
      return Response.json({ error: "Please upload at most 15 files per lecture." }, { status: 400 });
    }
    // A new lecture uses the lecture quota; adding photos to an existing one is a normal generation.
    const kind = photoStart ? "generation" : "lecture";
    const denied = await guardAI(kind);
    if (denied) return denied;
    const blocks = await filesToBlocks(files, photoStart ?? 1);
    const notes = await generateText([...blocks, { type: "text", text: EXTRACT_INSTRUCTIONS }], "low", 64000, "extract").catch(async (e) => {
      await refundAI(kind);
      throw e;
    });
    const title = notes.match(/^#\s+(.+)$/m)?.[1]?.trim() || "Untitled lecture";
    return Response.json({ notes, title });
  } catch (err) {
    if (err instanceof ConvertError) return Response.json({ error: err.message }, { status: 400 });
    return errorResponse(err);
  }
}
