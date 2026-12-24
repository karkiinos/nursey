"use client";
import type JSZipType from "jszip";
import { db, type StoredFile } from "./db";
import { openPdfJs, openZip } from "./uploadParts";

/**
 * Pictures of the original slides, drawn on the student's own device from the file she uploaded (nothing is sent anywhere).
 * A PDF page is drawn whole. A browser can't draw a PowerPoint slide, so there we show the slide's main picture, if it has one.
 */
export type SlideKind = "Slide" | "Page" | "Photo";
export interface SlideRef {
  kind: SlideKind;
  n: number;
}
export interface SlidePic {
  blob: Blob;
  /** False when it is only a picture taken from the slide, not the whole slide. */
  whole: boolean;
}

/** The first slide, page or photo a piece of text cites ("Slides 4-6" -> Slide 4). */
export function firstRef(text: string | undefined): SlideRef | null {
  const m = text?.match(/\b(Slide|Page|Photo)s?\s+(\d+)/i);
  return m ? { kind: (m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()) as SlideKind, n: Number(m[2]) } : null;
}

const WIDTH = 1200;
const COVER_WIDTH = 360;
const MIN_PICTURE = 20_000; // smaller ones are icons and logos (the server skips these too)

// ---------- One job at a time ----------
// Drawing pages side by side can crash a phone's tab. It also means the open file is never closed under a drawing.
let line: Promise<unknown> = Promise.resolve();
function inLine<T>(job: () => Promise<T>): Promise<T> {
  const run = line.then(job, job);
  line = run.catch(() => undefined);
  return run;
}

type Pdf = Awaited<ReturnType<typeof openPdfJs>>;
type Opened = { id: string; pdf?: Pdf; zip?: JSZipType };
let opened: Opened | null = null;
let closing: ReturnType<typeof setTimeout> | undefined;
async function close() {
  const was = opened;
  opened = null;
  await was?.pdf?.destroy().catch(() => undefined);
}
/** Keeps the last file open for a minute: a story or a quiz asks for many slides of the same one. */
async function open(file: StoredFile): Promise<Opened> {
  clearTimeout(closing);
  closing = setTimeout(() => void inLine(close), 60_000);
  if (opened?.id === file.id) return opened;
  await close();
  const data = new Uint8Array(await file.blob.arrayBuffer());
  opened = isPdf(file) ? { id: file.id, pdf: await openPdfJs(file.name, data) } : { id: file.id, zip: await openZip(file.name, data) };
  return opened;
}

const isPdf = (f: StoredFile) => f.mime === "application/pdf" || /\.pdf$/i.test(f.name);
const isPptx = (f: StoredFile) => /\.(pptx|ppsx)$/i.test(f.name);

async function filesOf(lectureId: string) {
  const files = (await db.files.where({ lectureId }).toArray()).sort((a, b) => a.addedAt - b.addedAt);
  return { photos: files.filter((f) => f.kind === "photo"), docs: files.filter((f) => f.kind === "document") };
}

/**
 * The file a marker points into. PDFs are numbered by page and PowerPoints by slide, each from 1, so with two PDFs in one
 * lecture "Page 4" could be either. Then there is no picture: the wrong slide would be worse than none.
 */
export function fileFor(kind: SlideKind, docs: StoredFile[]): StoredFile | undefined {
  if (docs.length === 1) return isPdf(docs[0]) || isPptx(docs[0]) ? docs[0] : undefined;
  if (kind === "Slide") {
    const decks = docs.filter(isPptx);
    return decks.length === 1 ? decks[0] : undefined;
  }
  // Word and text files use "Page" markers too.
  const paged = docs.filter((f) => !isPptx(f));
  return paged.length === 1 && isPdf(paged[0]) ? paged[0] : undefined;
}

const toJpeg = async (canvas: HTMLCanvasElement) => {
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  canvas.width = canvas.height = 0; // frees the memory right away (matters on phones)
  return blob;
};

async function drawPage(pdf: Pdf, n: number, width: number): Promise<Blob | null> {
  if (n < 1 || n > pdf.numPages) return null;
  const page = await pdf.getPage(n);
  const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  await page.render({ canvasContext: canvas.getContext("2d")!, viewport, intent: "print" }).promise;
  page.cleanup();
  return toJpeg(canvas);
}

const PICTURE_TYPE: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp" };

/** The biggest picture on PowerPoint slide n, leaving out ones that repeat through the deck (logos, backgrounds). */
async function slidePicture(zip: JSZipType, n: number): Promise<Blob | null> {
  const num = (p: string) => Number(p.match(/(\d+)\.xml$/)![1]);
  // The same order the server numbers them in (convert.ts).
  const slides = Object.keys(zip.files).filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p)).sort((a, b) => num(a) - num(b));
  if (!slides[n - 1]) return null;
  const media = async (p: string) => {
    const rels = (await zip.file(`${p.replace("slides/", "slides/_rels/")}.rels`)?.async("string")) ?? "";
    return new Set(Array.from(rels.matchAll(/Target="\.\.\/media\/([^"]+\.(?:jpe?g|png|gif|webp))"/gi), (m) => m[1]));
  };
  const all = await Promise.all(slides.map(media));
  let best: { name: string; bytes: Uint8Array } | null = null;
  for (const name of all[n - 1]) {
    if (all.filter((s) => s.has(name)).length > 2) continue;
    const bytes = await zip.file(`ppt/media/${name}`)?.async("uint8array");
    if (bytes && bytes.length >= MIN_PICTURE && bytes.length > (best?.bytes.length ?? 0)) best = { name, bytes };
  }
  return best && new Blob([best.bytes as BlobPart], { type: PICTURE_TYPE[best.name.toLowerCase().split(".").pop()!] });
}

const recent = new Map<string, Promise<SlidePic | null>>();
const KEEP = 40;

/** The picture for a citation, or null if there isn't one we can be sure of. */
export function slidePic(lectureId: string, { kind, n }: SlideRef): Promise<SlidePic | null> {
  const key = `${lectureId}:${kind}:${n}`;
  const had = recent.get(key);
  if (had) {
    recent.delete(key);
    recent.set(key, had); // most recently used goes last
    return had;
  }
  const made = (async (): Promise<SlidePic | null> => {
    const { photos, docs } = await filesOf(lectureId);
    if (kind === "Photo") return photos[n - 1] ? { blob: photos[n - 1].blob, whole: true } : null;
    const file = fileFor(kind, docs);
    if (!file) return null;
    return inLine(async () => {
      const { pdf, zip } = await open(file);
      const blob = pdf ? await drawPage(pdf, n, WIDTH) : await slidePicture(zip!, n);
      return blob && { blob, whole: !!pdf };
    });
  })().catch((e) => {
    console.warn("Couldn't draw a slide", e);
    recent.delete(key);
    return null;
  });
  recent.set(key, made);
  if (recent.size > KEEP) recent.delete(recent.keys().next().value!);
  return made;
}

/** A small picture of the lecture's first page for the library. Made once, then kept on the device. */
export async function makeCover(lectureId: string) {
  if (await db.covers.get(lectureId)) return;
  const blob = await inLine(async () => {
    if (await db.covers.get(lectureId)) return undefined;
    const { photos, docs } = await filesOf(lectureId);
    const file = docs.find((f) => isPdf(f) || isPptx(f));
    let big: Blob | null | undefined;
    if (file) {
      const { pdf, zip } = await open(file);
      if (pdf) return drawPage(pdf, 1, COVER_WIDTH);
      // PowerPoint usually saves a small picture of its first slide in the file.
      big = await zip!.file(/^docProps\/thumbnail\.jpe?g$/i)[0]?.async("blob");
      big ??= await slidePicture(zip!, 1);
    }
    big ??= photos[0]?.blob;
    if (!big) return null;
    const bmp = await createImageBitmap(big);
    const canvas = document.createElement("canvas");
    canvas.width = COVER_WIDTH;
    canvas.height = Math.max(1, Math.round((bmp.height / bmp.width) * COVER_WIDTH));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    return toJpeg(canvas);
  }).catch(() => null);
  if (blob === undefined) return;
  // null = this lecture has nothing to show, so it isn't tried again on every visit.
  await db.transaction("rw", [db.covers, db.lectures], async () => {
    if (await db.lectures.get(lectureId)) await db.covers.put({ lectureId, blob });
  });
}
