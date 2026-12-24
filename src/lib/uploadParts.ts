"use client";
/**
 * Vercel refuses any request over 4.5 MB, and real lecture decks are often 5-50 MB. So the browser
 * breaks an upload into small parts first: PDFs by page, PowerPoints by slide (pictures shrunk),
 * photos in batches. Smaller parts are also faster, because several are read at the same time.
 */
import type JSZipType from "jszip";

/** What /api/extract accepts (see UploadFile in convert.ts). */
export interface PartFile {
  name: string;
  mime: string;
  data: string; // base64
  /** Number of this file's first page, slide or photo, so markers stay right across parts. */
  start?: number;
  /** A page of a PDF sent as a picture. */
  page?: boolean;
}
type Piece = { name: string; mime: string; bytes: Uint8Array; start?: number; page?: boolean };

const PART_BYTES = 2.2 * 1024 * 1024; // about 2.9 MB once base64-encoded, safely under the 4.5 MB limit
const PAGES_PER_PART = 25;
const SLIDES_PER_PART = 30;
const MAX_FILES_PER_PART = 15;
const IMG_MAX = 1600;
export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;
/** All files in one upload together (each part is held in memory until it is sent). */
export const MAX_TOTAL_UPLOAD_BYTES = 150 * 1024 * 1024;

const SUPPORTED = /\.(pdf|pptx|ppsx|docx|txt|md|jpe?g|png|webp|gif|heic|heif)$/i;

/** Says what's wrong with a file before anything is uploaded (so it never costs the free lecture), or null if it's fine. */
export function fileProblem(f: File): string | null {
  if (!f.size) return `${f.name} is empty.`;
  if (/\.(ppt|pps|doc)$/i.test(f.name)) return `${f.name} is an older Office file. Open it, choose Save As, pick PDF, and upload that.`;
  if (/\.svg$/i.test(f.name) || f.type === "image/svg+xml") return `${f.name}: SVG pictures aren't supported. Save it as a PNG or JPG.`;
  if (!SUPPORTED.test(f.name) && !/^(image|text)\/|^application\/pdf$/.test(f.type))
    return `${f.name}: this file type isn't supported. Save it as a PDF and upload that.`;
  if (f.size > MAX_UPLOAD_BYTES) return `${f.name} is over 100 MB. Split it or save a smaller PDF.`;
  return null;
}

function toBase64(buf: Uint8Array): string {
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}

async function canvasJpeg(canvas: HTMLCanvasElement, quality = 0.82): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
  if (!blob) throw new Error("This device couldn't process that file. Try again on a computer.");
  return new Uint8Array(await blob.arrayBuffer());
}

type PdfJs = typeof import("pdfjs-dist/legacy/build/pdf.mjs");
type PdfJsDoc = Awaited<ReturnType<PdfJs["getDocument"]>["promise"]>;

export async function openPdfJs(name: string, data: Uint8Array): Promise<PdfJsDoc> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  try {
    return await pdfjs.getDocument({ data: data.slice() }).promise;
  } catch (e) {
    if ((e as Error).name === "PasswordException") throw new Error(`${name} has a password. Save a copy without one and upload that.`);
    throw new Error(`${name} couldn't be opened. Try saving it as a PDF again.`);
  }
}

/** Fallback for PDFs that can't be split (locked, damaged, or one huge page): photograph each page. */
async function renderPages(name: string, doc: PdfJsDoc, from: number, to?: number): Promise<Piece[]> {
  const out: Piece[] = [];
  const canvas = document.createElement("canvas");
  try {
    for (let n = from; n <= (to ?? doc.numPages); n++) {
      const page = await doc.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: IMG_MAX / Math.max(base.width, base.height) });
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      // "print" keeps drawing at full speed when the student switches to another tab.
      await page.render({ canvasContext: canvas.getContext("2d")!, viewport, intent: "print" }).promise;
      out.push({ name, mime: "image/jpeg", bytes: await canvasJpeg(canvas), start: n, page: true });
      page.cleanup();
    }
  } finally {
    canvas.width = canvas.height = 0; // frees the canvas memory right away (matters on phones)
  }
  return out;
}

async function splitPdf(name: string, data: Uint8Array): Promise<Piece[]> {
  // The page-picture fallback opens the file with pdf.js once and reuses it (opening it per heavy page
  // re-parsed a 100 MB file again and again and ran phones out of memory).
  let jsDoc: Promise<PdfJsDoc> | null = null;
  const renderPdfPages = async (from: number, to?: number) => renderPages(name, await (jsDoc ??= openPdfJs(name, data)), from, to);
  try {
    return await splitPdfWith(name, data, renderPdfPages);
  } finally {
    if (jsDoc) await (await (jsDoc as Promise<PdfJsDoc>).catch(() => null))?.destroy();
  }
}

async function splitPdfWith(
  name: string,
  data: Uint8Array,
  renderPdfPages: (from: number, to?: number) => Promise<Piece[]>,
): Promise<Piece[]> {
  const { PDFDocument } = await import("pdf-lib");
  let src;
  try {
    src = await PDFDocument.load(data, { updateMetadata: false });
  } catch {
    return renderPdfPages(1);
  }
  const total = src.getPageCount();
  if (data.length <= PART_BYTES && total <= PAGES_PER_PART) return [{ name, mime: "application/pdf", bytes: data, start: 1 }];

  const cut = async (from: number, to: number): Promise<Piece[]> => {
    const part = await PDFDocument.create();
    const pages = await part.copyPages(src, Array.from({ length: to - from + 1 }, (_, i) => from - 1 + i));
    pages.forEach((p) => part.addPage(p));
    const bytes = await part.save();
    if (bytes.length <= PART_BYTES) return [{ name, mime: "application/pdf", bytes, start: from }];
    // One heavy page, or a PDF whose pages all share the same pictures (splitting it never makes it smaller).
    const sharesEverything = to - from + 1 <= total / 2 && bytes.length > data.length * 0.8;
    if (from === to || sharesEverything) return renderPdfPages(from, to);
    const mid = Math.floor((from + to) / 2);
    return [...(await cut(from, mid)), ...(await cut(mid + 1, to))];
  };
  const out: Piece[] = [];
  try {
    // Start near the right size so a big file isn't cut over and over.
    const step = Math.max(1, Math.min(PAGES_PER_PART, Math.floor((PART_BYTES * 0.8 * total) / data.length)));
    for (let from = 1; from <= total; from += step) out.push(...(await cut(from, Math.min(total, from + step - 1))));
  } catch {
    return renderPdfPages(1);
  }
  return out;
}

/** Smaller copy of a slide picture. Keeps the original if the browser can't read it. */
async function shrink(bytes: Uint8Array, max: number): Promise<{ bytes: Uint8Array; jpeg: boolean }> {
  try {
    const bmp = await createImageBitmap(new Blob([bytes as BlobPart]));
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bmp.width * scale));
    canvas.height = Math.max(1, Math.round(bmp.height * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff"; // see-through pictures would turn black as JPEG
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const small = await canvasJpeg(canvas, 0.8);
    return small.length < bytes.length ? { bytes: small, jpeg: true } : { bytes, jpeg: false };
  } catch {
    return { bytes, jpeg: false };
  }
}

export async function openZip(name: string, data: Uint8Array): Promise<JSZipType> {
  const JSZip = (await import("jszip")).default;
  try {
    return await JSZip.loadAsync(data);
  } catch {
    throw new Error(`${name} couldn't be opened. Save it as a PDF and upload that.`);
  }
}

const PPTX_MIME = "application/vnd.openxmlformats-officedocument.presentationml.presentation";

/** Keeps only what the server reads (slide text, speaker notes, pictures), a group of slides at a time. */
async function splitPptx(name: string, data: Uint8Array): Promise<Piece[]> {
  const zip = await openZip(name, data);
  const JSZip = (await import("jszip")).default;
  const num = (p: string) => Number(p.match(/(\d+)\.xml$/)![1]);
  const slides = Object.keys(zip.files).filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p)).sort((a, b) => num(a) - num(b));
  if (!slides.length) throw new Error(`${name}: couldn't find any slides in this file. Save it as a PDF and upload that.`);

  const seen = new Set<string>(); // logos and backgrounds repeat on every slide; send each picture once
  const out: Piece[] = [];
  let part = new JSZip();
  let size = 0;
  let count = 0;
  let start = 1;
  const flush = async () => {
    if (count) out.push({ name, mime: PPTX_MIME, bytes: await part.generateAsync({ type: "uint8array", compression: "DEFLATE" }), start });
    part = new JSZip();
    start += count;
    size = count = 0;
  };
  for (const p of slides) {
    const files: [string, Uint8Array][] = [[p, await zip.file(p)!.async("uint8array")]];
    const relsPath = p.replace("slides/", "slides/_rels/") + ".rels";
    let rels = (await zip.file(relsPath)?.async("string")) ?? "";
    const notes = rels.match(/Target="\.\.\/notesSlides\/(notesSlide\d+\.xml)"/)?.[1];
    const notesFile = notes && zip.file(`ppt/notesSlides/${notes}`);
    if (notesFile) files.push([`ppt/notesSlides/${notes}`, await notesFile.async("uint8array")]);
    for (const m of new Set(Array.from(rels.matchAll(/Target="\.\.\/media\/([^"]+\.(?:jpe?g|png|gif|webp))"/gi), (x) => x[1]))) {
      const f = zip.file(`ppt/media/${m}`);
      if (!f || seen.has(m)) continue;
      seen.add(m);
      const original = await f.async("uint8array");
      if (original.length < 20_000) continue; // icons; the server skips these too
      let pic = original.length > 150_000 ? await shrink(original, IMG_MAX) : { bytes: original, jpeg: false };
      if (pic.bytes.length > 700_000) pic = await shrink(original, 1000);
      if (pic.bytes.length > 1_500_000) continue;
      const newName = pic.jpeg ? `${m}.jpg` : m;
      if (pic.jpeg) rels = rels.replaceAll(`../media/${m}"`, `../media/${newName}"`);
      files.push([`ppt/media/${newName}`, pic.bytes]);
    }
    files.push([relsPath, new TextEncoder().encode(rels)]);
    const bytes = files.reduce((n, [, b]) => n + b.length, 0);
    if (count && (size + bytes > PART_BYTES || count >= SLIDES_PER_PART)) await flush();
    files.forEach(([path, b]) => part.file(path, b));
    size += bytes;
    count++;
  }
  await flush();
  return out;
}

/** The server only reads a Word file's words, so its pictures are emptied out. */
async function slimDocx(name: string, data: Uint8Array): Promise<Uint8Array> {
  if (data.length <= PART_BYTES) return data;
  const zip = await openZip(name, data);
  for (const p of Object.keys(zip.files)) if (/^word\/(media|embeddings|fonts)\/./.test(p) && !zip.files[p].dir) zip.file(p, new Uint8Array());
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

/**
 * One request's worth of an upload. The files are only turned into base64 when the part is sent (encode()),
 * so a big upload isn't held in memory twice. sig fingerprints how the upload was split, so saved progress
 * is only reused for the same split.
 */
export interface UploadPart {
  encode(): PartFile[];
  sig: string;
  /** The part's first file (for messages such as "stopped before slide 31"). */
  first: Omit<PartFile, "data">;
}

/** Turns an upload into requests that each fit under the limit, in lecture order. Same files in, same parts out. */
export async function buildParts(files: { blob: Blob; name: string; mime: string }[], photoStart = 1): Promise<UploadPart[]> {
  const pieces: Piece[] = [];
  let photo = photoStart;
  for (const f of files) {
    const data = new Uint8Array(await f.blob.arrayBuffer());
    const ext = f.name.toLowerCase().split(".").pop() || "";
    if (f.mime === "application/pdf" || ext === "pdf") pieces.push(...(await splitPdf(f.name, data)));
    else if (ext === "pptx" || ext === "ppsx") pieces.push(...(await splitPptx(f.name, data)));
    else if (ext === "docx") pieces.push({ name: f.name, mime: f.mime, bytes: await slimDocx(f.name, data) });
    else if (f.mime.startsWith("image/")) pieces.push({ name: f.name, mime: f.mime, bytes: data, start: photo++ });
    else pieces.push({ name: f.name, mime: f.mime, bytes: data });
  }
  const tooBig = pieces.find((p) => p.bytes.length > PART_BYTES * 1.35);
  if (tooBig) throw new Error(`${tooBig.name} is too big to read. Save it as a PDF and upload that.`);

  const parts: Piece[][] = [];
  let size = 0;
  for (const p of pieces) {
    const last = parts[parts.length - 1];
    if (last && last.length < MAX_FILES_PER_PART && size + p.bytes.length <= PART_BYTES) {
      last.push(p);
      size += p.bytes.length;
    } else {
      parts.push([p]);
      size = p.bytes.length;
    }
  }
  return parts.map((part) => ({
    encode: () => part.map(({ bytes, ...p }) => ({ ...p, data: toBase64(bytes) })),
    sig: part.map((p) => `${p.name}:${p.start ?? ""}:${p.page ? "p" : ""}:${p.bytes.length}`).join("|"),
    first: { name: part[0].name, mime: part[0].mime, start: part[0].start, page: part[0].page },
  }));
}

/** Fingerprint of a whole split upload (see UploadPart.sig). */
export const partsSig = (parts: UploadPart[]) => `${parts.length}#${parts.map((p) => p.sig).join("/")}`;
