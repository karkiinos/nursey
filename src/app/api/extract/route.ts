import { generateText, errorResponse } from "@/lib/ai";
import { filesToBlocks, ConvertError, type UploadFile } from "@/lib/convert";
import { EXTRACT_INSTRUCTIONS } from "@/lib/prompts";
import { guardAI, refundAI, type QuotaKind, type UploadClaim } from "@/lib/account";

export const maxDuration = 300;

const PHOTO = /\.(jpe?g|png|gif|webp)$/i;
const isPhoto = (f: UploadFile) => f.mime.startsWith("image/") || PHOTO.test(f.name);
const posInt = (x: unknown) => (Number.isInteger(x) && (x as number) > 0 ? (x as number) : undefined);

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as {
      files?: unknown;
      photoStart?: unknown;
      part?: unknown;
      parts?: unknown;
      uploadId?: unknown;
    } | null;
    const files = body?.files;
    if (!Array.isArray(files) || files.length === 0) {
      return Response.json({ error: "No files were uploaded." }, { status: 400 });
    }
    if (files.length > 15) {
      return Response.json({ error: "Please upload at most 15 files per lecture." }, { status: 400 });
    }
    const valid = files.every(
      (f) => f && typeof f.name === "string" && typeof f.mime === "string" && typeof f.data === "string" && f.data.length > 0,
    );
    if (!valid) return Response.json({ error: "That upload couldn't be read. Please try again." }, { status: 400 });
    const upload = files as UploadFile[];

    const photoStart = posInt(body?.photoStart);
    const parts = Math.min(posInt(body?.parts) ?? 1, 60);
    const part = Number.isInteger(body?.part) && (body!.part as number) >= 0 && (body!.part as number) < parts ? (body!.part as number) : 0;
    const uploadId = typeof body?.uploadId === "string" && /^[a-f0-9]{32}$/.test(body.uploadId) ? body.uploadId : undefined;

    // What this request costs the student:
    // - photos added to an existing lecture: a normal generation (photos only, so documents can't come in this way);
    // - a later part of a big upload: a generation, but only with the upload id that part 1 returned;
    // - anything else is a new lecture. The browser can't skip the lecture quota by claiming to be "part 2".
    let kind: QuotaKind;
    let claim: UploadClaim | undefined;
    if (photoStart) {
      if (!upload.every(isPhoto)) {
        return Response.json({ error: "Only photos can be added to a lecture. Upload documents as a new lecture." }, { status: 400 });
      }
      kind = "generation";
    } else if (uploadId) {
      kind = "generation";
      claim = { use: uploadId };
    } else {
      kind = "lecture";
      claim = { start: parts };
    }

    // Free is one upload; adding photos to it afterwards is Pro.
    const guard = await guardAI(kind, claim, !!photoStart);
    if (guard.denied) return guard.denied;
    const partNote =
      parts > 1 ? `\n\nThis is part ${part + 1} of ${parts} of one lecture. Transcribe only this part, and use the page or slide numbers given above.` : "";
    let notes: string;
    try {
      const blocks = await filesToBlocks(upload, photoStart ?? 1);
      notes = await generateText([...blocks, { type: "text", text: EXTRACT_INSTRUCTIONS + partNote }], "low", 64000, "extract");
    } catch (e) {
      // An unreadable file or a failed AI call never costs the free lecture.
      await refundAI(kind, { opened: guard.uploadId, used: claim && "use" in claim ? claim.use : undefined });
      throw e;
    }
    const title = notes.match(/^#\s+(.+)$/m)?.[1]?.trim() || "Untitled lecture";
    return Response.json({ notes, title, uploadId: guard.uploadId ?? uploadId });
  } catch (err) {
    if (err instanceof ConvertError) return Response.json({ error: err.message }, { status: 400 });
    return errorResponse(err);
  }
}
