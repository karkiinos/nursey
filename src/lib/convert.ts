import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import JSZip from "jszip";
import mammoth from "mammoth";

type Block = Anthropic.Beta.BetaContentBlockParam;
type ImgType = "image/jpeg" | "image/png" | "image/gif" | "image/webp";

export interface UploadFile {
  name: string;
  mime: string;
  data: string; // base64
  /** Number of this file's first page, slide or photo. Big uploads arrive in parts (see uploadParts.ts). */
  start?: number;
  /** A page of a PDF sent as a picture. */
  page?: boolean;
}

const IMG_TYPES: Record<string, ImgType> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
};
const MAX_IMG_BYTES = 4.5 * 1024 * 1024;
const MAX_PPTX_IMAGES = 40;

const ext = (name: string) => name.toLowerCase().split(".").pop() || "";

export class ConvertError extends Error {}

/**
 * Turns uploaded files into Claude content blocks.
 * PDFs and images go to Claude directly (it reads text in figures and photos);
 * Word and PowerPoint are unpacked here first.
 */
export async function filesToBlocks(files: UploadFile[], photoStart = 1): Promise<Block[]> {
  const blocks: Block[] = [];
  let photoN = photoStart;
  for (const f of files) {
    const e = ext(f.name);
    const buf = Buffer.from(f.data, "base64");
    const start = Number.isInteger(f.start) && f.start! > 0 ? f.start! : 0;
    if (!f.page && (f.mime === "application/pdf" || e === "pdf")) {
      blocks.push({ type: "text", text: `File: ${f.name} (PDF; use [Page N] markers${start > 1 ? `. This is a later part of it: number its first page [Page ${start}], the next [Page ${start + 1}], and so on` : ""})` });
      blocks.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: f.data } });
    } else if (f.mime.startsWith("image/") || IMG_TYPES[e]) {
      const media = (IMG_TYPES[e] || f.mime) as ImgType;
      if (!Object.values(IMG_TYPES).includes(media)) {
        throw new ConvertError(`${f.name}: this image type isn't supported. Use JPG, PNG or WebP.`);
      }
      blocks.push({ type: "text", text: f.page && start ? `[Page ${start}] (picture of this page from ${f.name}; use the [Page ${start}] marker)` : `[Photo ${start || photoN}] (${f.name})` });
      blocks.push({ type: "image", source: { type: "base64", media_type: media, data: f.data } });
      photoN++;
    } else if (e === "docx") {
      const { value } = await mammoth.extractRawText({ buffer: buf }).catch(() => {
        throw new ConvertError(`${f.name} couldn't be opened. Save it as a PDF and upload that.`);
      });
      blocks.push({ type: "text", text: `File: ${f.name} (Word document; use [Page 1] for all of it unless headings make sections clearer)\n\n${value}` });
    } else if (e === "pptx" || e === "ppsx") {
      blocks.push(...(await pptxToBlocks(f.name, buf, start || 1)));
    } else if (e === "txt" || e === "md" || f.mime.startsWith("text/")) {
      blocks.push({ type: "text", text: `File: ${f.name} (text notes; use [Page 1])\n\n${buf.toString("utf8")}` });
    } else {
      throw new ConvertError(
        `${f.name}: this file type isn't supported yet. Export it to PDF (File → Save as / Export → PDF) and upload that.`,
      );
    }
  }
  if (!blocks.length) throw new ConvertError("No files were uploaded.");
  return blocks;
}

function xmlText(xml: string) {
  // Paragraph breaks then each text run.
  return xml
    .split(/<\/a:p>/)
    .map((p) => Array.from(p.matchAll(/<a:t>([^<]*)<\/a:t>/g)).map((m) => m[1]).join(""))
    .filter((s) => s.trim())
    .map(decode)
    .join("\n");
}
const decode = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

async function pptxToBlocks(name: string, buf: Buffer, start: number): Promise<Block[]> {
  const zip = await JSZip.loadAsync(buf).catch(() => {
    throw new ConvertError(`${name} couldn't be opened. Save it as a PDF and upload that.`);
  });
  const slidePaths = Object.keys(zip.files)
    .filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p))
    .sort((a, b) => Number(a.match(/(\d+)\.xml/)![1]) - Number(b.match(/(\d+)\.xml/)![1]));
  const out: Block[] = [{ type: "text", text: `File: ${name} (PowerPoint; use [Slide N] markers)` }];
  let images = 0;
  for (let i = 0; i < slidePaths.length; i++) {
    const p = slidePaths[i];
    const n = start + i;
    const xml = await zip.file(p)!.async("string");
    const relsPath = p.replace("slides/", "slides/_rels/") + ".rels";
    const rels = (await zip.file(relsPath)?.async("string")) || "";
    let notes = "";
    const notesTarget = rels.match(/Target="\.\.\/notesSlides\/(notesSlide\d+\.xml)"/);
    if (notesTarget) {
      const nx = await zip.file(`ppt/notesSlides/${notesTarget[1]}`)?.async("string");
      if (nx) notes = xmlText(nx).replace(/^\d+$/gm, "").trim();
    }
    out.push({ type: "text", text: `[Slide ${n}]\n${xmlText(xml) || "(no text on slide)"}${notes ? `\nNotes: ${notes}` : ""}` });

    const media = Array.from(rels.matchAll(/Target="\.\.\/media\/([^"]+)"/g)).map((m) => m[1]);
    for (const m of media) {
      if (images >= MAX_PPTX_IMAGES) break;
      const type = IMG_TYPES[ext(m)];
      if (!type) continue;
      const data = await zip.file(`ppt/media/${m}`)?.async("nodebuffer");
      // Skip tiny images (logos, icons) and anything too big for the API.
      if (!data || data.length < 20_000 || data.length > MAX_IMG_BYTES) continue;
      out.push({ type: "text", text: `Image on Slide ${n}:` });
      out.push({ type: "image", source: { type: "base64", media_type: type, data: data.toString("base64") } });
      images++;
    }
  }
  if (slidePaths.length === 0) throw new ConvertError(`${name}: couldn't find any slides in this file.`);
  return out;
}
