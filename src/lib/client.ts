"use client";
import { db, uid, type Lecture, type Question, type Card } from "./db";
import { buildParts, fileProblem, partsSig, MAX_TOTAL_UPLOAD_BYTES, type UploadPart } from "./uploadParts";
import { sameStem } from "./quality";
import { beginJob, dropJob, endJob, jobReady, setLiveText } from "./jobs";
import { transcriptCount, transcriptNotes } from "./transcript";
import type { Guide, GenQuestion, GenCard, Coverage } from "./schemas";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Longer than the server's own 300-second limit, so a request that never answers (e.g. after the laptop slept) can't hang forever. */
const REQUEST_TIMEOUT_MS = 330_000;
const timeoutSignal = () => (typeof AbortSignal !== "undefined" && "timeout" in AbortSignal ? AbortSignal.timeout(REQUEST_TIMEOUT_MS) : undefined);

export async function api<T>(path: string, body: unknown): Promise<T> {
  const payload = JSON.stringify(body);
  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, signal: timeoutSignal() });
    } catch (e) {
      if ((e as Error).name === "TimeoutError") throw new Error("That took too long. Please try again.");
      throw e;
    }
    const data = await res.json().catch(() => ({
      error:
        res.status === 413 ? "That file is too big to send. Save it as a PDF and try again."
        : res.status === 504 ? "That took too long. Please try again."
        : `Server error (${res.status}). Please try again.`,
    }));
    // The student already has a few AI jobs running (other parts, other tabs): wait for one to finish (up to ~2 minutes).
    if (res.status === 429 && data.code === "busy" && attempt < 20) {
      await sleep(6000);
      continue;
    }
    if (!res.ok) throw new Error(data.error || `Server error (${res.status})`);
    return data as T;
  }
}

const IMG_MAX = 1600;
/** Picture types the AI reads as they are. */
const SENDABLE_IMAGE = /^image\/(jpeg|png|gif|webp)$/;

/** Shrinks photos/screenshots before upload (fast, cheap, works with phone camera shots). Throws if the photo can't be used. */
export async function prepareImage(file: File): Promise<{ blob: Blob; name: string; mime: string }> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    // This browser can't open it (e.g. an iPhone HEIC photo in Chrome on a computer). Caught here, before anything
    // is uploaded, so it never uses up the free lecture.
    if (SENDABLE_IMAGE.test(file.type)) return { blob: file, name: file.name, mime: file.type };
    throw new Error(
      `${file.name}: this browser can't open that kind of photo. Save it as a JPG or PNG, or upload it from your iPhone or iPad directly.`,
    );
  }
  const canvas = document.createElement("canvas");
  try {
    const scale = Math.min(1, IMG_MAX / Math.max(bmp.width, bmp.height));
    canvas.width = Math.max(1, Math.round(bmp.width * scale));
    canvas.height = Math.max(1, Math.round(bmp.height * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff"; // see-through screenshots would otherwise turn black as JPEG
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    if (blob) return { blob, name: file.name.replace(/\.\w+$/, "") + ".jpg", mime: "image/jpeg" };
    if (SENDABLE_IMAGE.test(file.type)) return { blob: file, name: file.name, mime: file.type };
    throw new Error(`${file.name} couldn't be processed on this device. Try a smaller photo.`);
  } finally {
    bmp.close();
    canvas.width = canvas.height = 0; // frees the memory now, not whenever the browser gets to it (matters on phones)
  }
}

/** One photo at a time: decoding many camera photos at once can crash a phone's browser tab. */
async function prepareImages(files: File[]) {
  const out: { blob: Blob; name: string; mime: string }[] = [];
  for (const f of files) out.push(await prepareImage(f));
  return out;
}

export function isImage(f: File) {
  return (f.type.startsWith("image/") && f.type !== "image/svg+xml") || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(f.name);
}

const PARTS_AT_ONCE = 3; // the server allows 4 AI requests at once on Free (account.ts MAX_IN_FLIGHT)
const MAX_NOTES_CHARS = 250_000; // same limit as the server (ratelimit.ts)
const NOTES_BUDGET = MAX_NOTES_CHARS - 1_000; // room for the "stopped here" note

function partLabel(part: UploadPart) {
  const f = part.first;
  if (!f.start) return f.name;
  const unit = /\.(pptx|ppsx)$/i.test(f.name) ? "slide" : f.mime.startsWith("image/") && !f.page ? "photo" : "page";
  return `${f.name}, ${unit} ${f.start}`;
}

/**
 * Reads a whole upload, part by part, and joins the notes in order. Finished parts are kept if another fails.
 * Part 1 goes first: it counts as the lecture and returns the upload id the server wants with every other part.
 * If the notes grow past what one lecture can hold, the rest isn't read (so it isn't paid for) and the lecture
 * says where it stopped.
 */
async function readFiles(id: string, files: { blob: Blob; name: string; mime: string }[]) {
  const parts = await buildParts(files);
  const sig = partsSig(parts);
  const saved = (await db.lectures.get(id))?.readParts;
  // Progress saved before fingerprints existed has no sig; reuse it as before.
  const same = !!saved && saved.total === parts.length && (saved.sig === undefined || saved.sig === sig);
  const notes: Record<number, string> = same ? { ...saved.notes } : {};
  let uploadId = same ? saved.uploadId : undefined;

  const read = async (i: number) => {
    const res = await api<{ notes: string; uploadId?: string }>("/api/extract", {
      files: parts[i].encode(),
      part: i,
      parts: parts.length,
      ...(uploadId ? { uploadId } : {}),
    });
    notes[i] = res.notes;
    if (i === 0 && res.uploadId) uploadId = res.uploadId;
    if (parts.length > 1) await db.lectures.update(id, { readParts: { total: parts.length, notes: { ...notes }, sig, uploadId } });
  };

  if (notes[0] === undefined) await read(0);
  const charsBefore = (i: number) => Object.entries(notes).reduce((n, [k, v]) => (Number(k) < i ? n + v.length : n), 0);
  const todo = parts.map((_, i) => i).filter((i) => notes[i] === undefined);
  const skipped = new Set<number>();
  let failed: unknown;
  const worker = async () => {
    for (let i = todo.shift(); i !== undefined && !failed; i = todo.shift()) {
      if (charsBefore(i) >= NOTES_BUDGET) {
        skipped.add(i); // already more than one lecture can hold: don't pay to read the rest
        continue;
      }
      try {
        await read(i);
      } catch (e) {
        failed ??= e;
      }
    }
  };
  await Promise.all(Array.from({ length: PARTS_AT_ONCE }, worker));

  const pieces: string[] = [];
  let total = 0;
  let used = 0;
  for (; used < parts.length; used++) {
    if (notes[used] === undefined) {
      if (skipped.has(used) || total >= NOTES_BUDGET) break;
      throw failed ?? new Error("Part of this upload couldn't be read. Please try again.");
    }
    let piece = (used ? notes[used].replace(/^\s*#\s+.+\n?/, "") : notes[used]).trim();
    if (total + piece.length > NOTES_BUDGET) {
      if (used > 0) break;
      piece = piece.slice(0, NOTES_BUDGET);
    }
    pieces.push(piece);
    total += piece.length + 2;
  }
  if (used < parts.length) {
    pieces.push(
      `> ⚠️ This upload was too long for one lecture, so Nursely stopped before ${partLabel(parts[used])}. Upload the rest as a new lecture.`,
    );
  }
  const title = notes[0].match(/^#\s+(.+)$/m)?.[1]?.trim() || "Untitled lecture";
  return { notes: pieces.join("\n\n"), title };
}

async function setStatus(id: string, statusText: string) {
  await db.lectures.update(id, { statusText, stepAt: Date.now() });
}

/**
 * Runs a job only if no tab (this one or another) is already running the job with this name.
 * Returns false when it was already running elsewhere, so the AI allowance is never spent twice on one thing.
 */
export async function onlyOneTab(name: string, job: () => Promise<void>): Promise<boolean> {
  if (!navigator.locks) {
    await job();
    return true;
  }
  return navigator.locks.request(name, { ifAvailable: true }, async (lock) => {
    if (!lock) return false;
    await job();
    return true;
  });
}

// One worker per lecture, in this tab or any other, so a student never spends their AI allowance twice on the same quiz.
const workingHere = new Set<string>();
const lockName = (id: string) => `nursely-lecture-${id}`;

async function workOn(id: string, job: () => Promise<void>): Promise<boolean> {
  if (workingHere.has(id)) return false;
  workingHere.add(id);
  try {
    return await onlyOneTab(lockName(id), job);
  } finally {
    workingHere.delete(id);
  }
}

/** False when a lecture says "processing" but its page was closed, so nothing is actually working on it. */
export async function isLectureRunning(id: string) {
  if (workingHere.has(id)) return true;
  const held = navigator.locks ? (await navigator.locks.query()).held : undefined;
  return !!held?.some((l) => l.name === lockName(id));
}

/** Full pipeline for a new lecture: store files -> transcribe -> study guide and first questions together -> flashcards. */
export async function createLecture(files: File[], course: string, title?: string, folderId?: string, transcript?: string) {
  const problem = files.map(fileProblem).find(Boolean);
  if (problem) throw new Error(problem);
  if (files.reduce((n, f) => n + f.size, 0) > MAX_TOTAL_UPLOAD_BYTES) {
    throw new Error("That's more than 150 MB at once. Upload these files as separate lectures.");
  }
  const id = uid();
  // Photos are checked and shrunk before the lecture exists, so one unreadable photo never uses up the free lecture.
  const prepared: { blob: Blob; name: string; mime: string; photo: boolean }[] = [];
  for (const f of files) prepared.push(isImage(f) ? { ...(await prepareImage(f)), photo: true } : { blob: f as Blob, name: f.name, mime: f.type, photo: false });
  const photoCount = prepared.filter((p) => p.photo).length;
  await db.lectures.add({
    id,
    title: title || files[0]?.name.replace(/\.\w+$/, "") || "New lecture",
    customTitle: Boolean(title),
    course: course || "Med-Surg",
    ...(folderId ? { folderId } : {}),
    ...(transcript?.trim() ? { transcript: transcript.trim() } : {}),
    createdAt: Date.now(),
    status: "processing",
    statusText: "Reading your nursing lecture (slides, tables & photos)…",
    stepAt: Date.now(),
    notes: "",
    photoCount,
  });
  // addedAt keeps the upload order (files saved in the same millisecond used to come back in random order on a retry).
  const base = Date.now();
  await db.files.bulkAdd(
    prepared.map((p, i) => ({ id: uid(), lectureId: id, name: p.name, mime: p.mime, blob: p.blob, kind: p.photo ? ("photo" as const) : ("document" as const), addedAt: base + i })),
  );
  void workOn(id, () => lectureJob(id, prepared, title));
  return id;
}

/** Runs the pipeline and keeps the "working in the background" list up to date. */
async function lectureJob(id: string, files: { blob: Blob; name: string; mime: string }[], title?: string) {
  const key = `lecture:${id}`;
  const lec = await db.lectures.get(id);
  beginJob({ key, title: lec?.title ?? "Your lecture", doing: "Making your study guide", done: "Your study guide is ready", href: `/lecture/${id}`, estimateMs: 180_000 });
  try {
    await processLecture(id, files, title);
    endJob(key, undefined, "Your quiz and flashcards are ready");
  } catch (e) {
    if (!(await db.lectures.get(id))) return dropJob(key); // she deleted it
    await db.lectures.update(id, { status: "error", statusText: (e as Error).message });
    endJob(key, e);
  }
}

async function processLecture(id: string, prepared: { blob: Blob; name: string; mime: string }[], title?: string) {
  let lec = (await db.lectures.get(id))!;
  if (!lec.notes) {
    const { notes, title: aiTitle } = await readFiles(id, prepared);
    const said = lec.transcript ? transcriptNotes(lec.transcript, MAX_NOTES_CHARS - notes.length - 100) : "";
    // The transcript now lives in the notes, so the pasted copy isn't kept twice.
    await db.lectures.update(id, { notes: said ? `${notes}\n\n${said}` : notes, title: title || aiTitle, readParts: undefined, transcript: undefined });
    lec = (await db.lectures.get(id))!;
  }
  // The guide and the first questions are written at the same time, so neither waits for the other.
  // Flashcards follow the guide: Free allows 4 AI requests at once, and this keeps one spare for the tutor.
  const writingQuiz = "Writing your NCLEX-style quiz and flashcards…";
  await setStatus(id, lec.guide ? writingQuiz : "Writing your nursing study guide and first questions…");
  const cardCount = await db.cards.where({ lectureId: id }).filter((c) => !c.mine).count();
  const guideThenCards = async () => {
    if (!lec.guide) {
      await buildGuide(id);
      jobReady(`lecture:${id}`);
      await setStatus(id, writingQuiz);
    }
    if (!cardCount) await generateCards(id, 25);
  };
  // Let both finish even if one fails, so a retry only redoes the part that is missing.
  const results = await Promise.allSettled([writeFirstQuestions(id), guideThenCards()]);
  await alignTopics(id);
  const failed = results.find((r) => r.status === "rejected");
  if (failed) throw failed.reason;
  await db.lectures.update(id, { status: "ready", statusText: undefined });
}

const FIRST_SET = 10;
const FIRST_SET_SATA = 3;

/** The questions every new lecture starts with. After an interruption it only writes the ones still missing. */
async function writeFirstQuestions(id: string) {
  const lec = await db.lectures.get(id);
  const have = await db.questions.where({ lectureId: id }).toArray();
  if (have.length && lec?.firstQuiz !== "writing") return; // finished before
  const count = FIRST_SET - have.length;
  if (count > 0) {
    await db.lectures.update(id, { firstQuiz: "writing" });
    const sata = Math.min(count, Math.max(0, FIRST_SET_SATA - have.filter((q) => q.type === "sata").length));
    await generateQuestions(id, count, sata);
  }
  await db.lectures.update(id, { firstQuiz: undefined });
}

/** True while a new lecture's first questions are still arriving (in this tab or another). */
export async function firstQuestionsComing(id: string) {
  const lec = await db.lectures.get(id);
  return lec?.status === "processing" && lec.firstQuiz === "writing" && (await isLectureRunning(id));
}

/** "Slides 3-5, Photo 2" -> Set { "slide 3", "slide 4", "slide 5", "photo 2" } */
function markersIn(text: string) {
  const out = new Set<string>();
  for (const m of text.matchAll(/\b(Slide|Page|Photo|Transcript)s?\s+((?:\d+|\s|,|&|and|to|[-–—])+)/gi)) {
    for (const r of m[2].matchAll(/(\d+)(?:\s*(?:[-–—]|to)\s*(\d+))?/g)) {
      const from = Number(r[1]);
      const to = Math.min(r[2] ? Number(r[2]) : from, from + 300);
      for (let n = from; n <= to; n++) out.add(`${m[1].toLowerCase()} ${n}`);
    }
  }
  return out;
}

/**
 * The first questions are written before the study guide has named its topics. Once both exist, file each question
 * under the guide topic that covers its slide, so Learn, the topic map and topic quizzes find it.
 */
async function alignTopics(id: string) {
  const topics = (await db.lectures.get(id))?.guide?.topics;
  if (!topics?.length) return;
  const names = new Set(topics.map((t) => t.name));
  const covers = topics.map((t) => ({ name: t.name, sources: markersIn(t.sources) }));
  for (const q of await db.questions.where({ lectureId: id }).toArray()) {
    if (names.has(q.topic)) continue;
    const cited = [...markersIn(q.source)];
    // The narrowest topic that covers the slide is the most specific one.
    const match = covers.filter((t) => cited.some((c) => t.sources.has(c))).sort((a, b) => a.sources.size - b.sources.size)[0];
    if (match) await db.questions.update(q.id, { topic: match.name });
  }
}

/** Resume a lecture whose processing failed or was interrupted (e.g. the tab was closed). */
export async function retryLecture(id: string) {
  await workOn(id, async () => {
    const lec = await db.lectures.get(id);
    if (!lec) return;
    await db.lectures.update(id, { status: "processing", statusText: lec.notes ? "Picking up where it stopped…" : "Reading your lecture…", stepAt: Date.now() });
    const files = (await db.files.where({ lectureId: id }).toArray()).sort((a, b) => a.addedAt - b.addedAt);
    // A title the student typed stays; otherwise the AI's title (from the slides) replaces the file name.
    await lectureJob(id, files, lec.customTitle ? lec.title : undefined);
  });
}

export async function buildGuide(id: string) {
  const lec = (await db.lectures.get(id))!;
  const { guide } = await api<{ guide: Guide }>("/api/guide", { notes: lec.notes, course: lec.course });
  if (await db.lectures.get(id)) await db.lectures.update(id, { guide });
}

/**
 * Adds photos/screenshots to an existing lecture: they are read and appended to the notes.
 * Nothing is saved until the photos have been read, so a failure leaves the lecture as it was.
 */
export async function addPhotos(id: string, files: File[]) {
  const prepared = await prepareImages(files);
  let error: unknown;
  const ran = await workOn(id, async () => {
    try {
      const lec = (await db.lectures.get(id))!;
      if (lec.notes.length > NOTES_BUDGET - 2_000) {
        throw new Error("This lecture is already as long as one lecture can be. Upload these photos as a new lecture.");
      }
      const start = (lec.photoCount || 0) + 1;
      const read: string[] = [];
      for (const part of await buildParts(prepared, start)) {
        const { notes } = await api<{ notes: string }>("/api/extract", { files: part.encode(), photoStart: start });
        read.push(notes.replace(/^#\s+.+\n?/m, "").trim());
      }
      let notes = `${lec.notes.trim()}\n\n${read.join("\n\n")}\n`;
      if (notes.length > MAX_NOTES_CHARS) notes = `${notes.slice(0, NOTES_BUDGET)}\n\n> ⚠️ The lecture got too long, so the end of these photos was left out.\n`;
      const base = Date.now();
      await db.transaction("rw", [db.files, db.lectures], async () => {
        await db.files.bulkAdd(
          prepared.map((p, i) => ({ id: uid(), lectureId: id, name: p.name, mime: p.mime, blob: p.blob, kind: "photo" as const, addedAt: base + i })),
        );
        await db.lectures.update(id, { photoCount: start - 1 + prepared.length, notes });
      });
      await buildGuide(id);
    } catch (e) {
      error = e;
    }
  });
  if (error) throw error;
  if (!ran) throw new Error("This lecture is still being worked on. Try again in a moment.");
}

/** Adds what the professor said to a lecture she already has, then rewrites the study guide with it. No AI reads it first. */
export async function addTranscript(id: string, raw: string) {
  let error: unknown;
  const ran = await workOn(id, async () => {
    try {
      const { notes } = (await db.lectures.get(id))!;
      const said = transcriptNotes(raw, MAX_NOTES_CHARS - notes.length - 100, transcriptCount(notes) + 1);
      if (!said) throw new Error(notes.length > NOTES_BUDGET - 3_000 ? "This lecture is already as long as one lecture can be." : "There are no words in that transcript.");
      await db.lectures.update(id, { notes: `${notes.trim()}\n\n${said}\n` });
      await buildGuide(id).catch((e) => {
        throw new Error(`Your transcript is saved, but the study guide couldn't be rewritten: ${(e as Error).message}`);
      });
    } catch (e) {
      error = e;
    }
  });
  if (error) throw error;
  if (!ran) throw new Error("This lecture is still being worked on. Try again in a moment.");
}

type QuizOpts = { focus?: string; topics?: string[]; fromNotes?: boolean };

/** Everything the student wrote or highlighted for a lecture, newest first, for the quiz writer ("" = nothing yet). */
export async function studentNotes(lectureId: string) {
  const lec = await db.lectures.get(lectureId);
  const cards = await db.cards.where({ lectureId }).filter((c) => !!c.note?.trim() || !!c.mine).toArray();
  const lines = [
    lec?.myNotes?.trim().slice(0, 2000) ?? "",
    ...[...(lec?.highlights ?? [])].reverse().map((h) => `- Highlighted: ${h.text.slice(0, 300)}${h.note ? ` (note: ${h.note})` : ""}`),
    ...cards.reverse().map((c) => `- ${c.mine ? "Made a flashcard" : "Note on a flashcard"}: ${c.front.slice(0, 150)} / ${(c.mine ? c.back : "").slice(0, 150)} ${(c.note ?? "").slice(0, 200)}`),
  ];
  return lines.filter(Boolean).join("\n").slice(0, 4000);
}

const FIRST_BATCH = 3; // small, so the student can start answering sooner
const BATCH_MAX = 8;
const BATCHES_AT_ONCE = 3; // leaves one of Free's 4 requests spare (account.ts MAX_IN_FLIGHT)

/** 10 questions -> a batch of 3, then one of 7. The SATA questions are spread across the batches. */
function planBatches(count: number, sataCount: number) {
  const sizes: number[] = [];
  if (count <= FIRST_BATCH + 1) sizes.push(count);
  else {
    const rest = count - FIRST_BATCH;
    const n = Math.ceil(rest / BATCH_MAX);
    sizes.push(FIRST_BATCH, ...Array.from({ length: n }, (_, i) => Math.floor(rest / n) + (i < rest % n ? 1 : 0)));
  }
  let done = 0;
  return sizes.map((size) => {
    const before = Math.round((sataCount * done) / count);
    done += size;
    return { size, sata: Math.round((sataCount * done) / count) - before };
  });
}

/**
 * Writes questions in batches and saves each one as soon as it is checked (onBatch), so nobody waits for the last
 * question to see the first. Whole-lecture batches run at the same time, each on its own stretch of slides so they
 * can't repeat each other. Batches on one focus or topic run in turn, each told what the ones before it asked.
 */
export async function generateQuestions(
  lectureId: string,
  count: number,
  sataCount: number,
  opts: QuizOpts = {},
  onBatch?: (rows: Question[]) => Promise<void>,
) {
  const batches = planBatches(count, sataCount);
  const markers = sourceMarkers((await db.lectures.get(lectureId))?.notes ?? "");
  const split = !opts.focus?.trim() && !opts.topics?.length && !opts.fromNotes && batches.length > 1 && markers.length >= batches.length * 4;
  let upTo = 0;
  const jobs = batches.map((b) => {
    const from = Math.round((markers.length * upTo) / count);
    upTo += b.size;
    return { ...b, only: split ? markers.slice(from, Math.round((markers.length * upTo) / count)) : undefined };
  });

  const out: Question[] = [];
  let failed: unknown;
  const worker = async () => {
    for (let job = jobs.shift(); job && !failed; job = jobs.shift()) {
      try {
        const rows = await generateBatch(lectureId, job.size, job.sata, opts, job.only);
        out.push(...rows);
        if (rows.length) await onBatch?.(rows);
      } catch (e) {
        failed ??= e;
      }
    }
  };
  await Promise.all(Array.from({ length: split ? BATCHES_AT_ONCE : 1 }, worker));
  if (failed) throw failed; // finished batches are already saved
  return out;
}

async function generateBatch(lectureId: string, count: number, sataCount: number, opts: QuizOpts, onlySources?: string[]) {
  const lec = (await db.lectures.get(lectureId))!;
  const existing = await db.questions.where({ lectureId }).toArray();
  const coverage = buildCoverage(lec, existing);
  if (onlySources) coverage.untouchedSources = coverage.untouchedSources.filter((s) => onlySources.includes(s));
  const { questions } = await api<{ questions: GenQuestion[] }>("/api/quiz", {
    notes: lec.notes,
    count,
    sataCount,
    focus: opts.focus,
    topics: opts.topics,
    avoidStems: existing.slice(-120).map((q) => q.stem.slice(0, 220)),
    course: lec.course,
    coverage,
    onlySources,
    studentNotes: await studentNotes(lectureId),
    fromNotes: opts.fromNotes,
  });
  return db.transaction("rw", [db.lectures, db.questions], async () => {
    if (!(await db.lectures.get(lectureId))) return []; // deleted while the questions were being written
    // Another batch may have saved questions since this one started.
    const saved = await db.questions.where({ lectureId }).toArray();
    const now = Date.now();
    const rows: Question[] = questions
      .filter((q) => !saved.some((s) => sameStem(s.stem, q.stem)))
      .map((q, i) => ({ ...q, options: shuffle(q.options), id: uid(), lectureId, createdAt: now + i }));
    await db.questions.bulkAdd(rows);
    return rows;
  });
}

/** Every "## [Slide 4]" style marker in the notes, in order. */
function sourceMarkers(notes: string) {
  return [...new Set([...notes.matchAll(/^##\s*\[(Slide|Page|Photo|Transcript)\s+(\d+)\]/gim)].map((m) => `${m[1]} ${m[2]}`))];
}

/** Tells the quiz writer which topics/slides are under-tested and which facts are used up. */
function buildCoverage(lec: Lecture, existing: Question[]): Coverage {
  const counts = new Map<string, number>();
  for (const t of lec.guide?.topics ?? []) counts.set(t.name, 0);
  const live = existing.filter((q) => !q.flagged);
  for (const q of live) if (counts.has(q.topic)) counts.set(q.topic, (counts.get(q.topic) ?? 0) + 1);
  const topics = [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.count - b.count)
    .slice(0, 15);

  const cited = new Set<string>();
  for (const q of live) {
    const text = `${q.source} ${q.options.map((o) => o.rationale).join(" ")}`;
    for (const m of text.matchAll(/\b(Slide|Page|Photo|Transcript)s?\s+(\d+)/gi)) {
      cited.add(`${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} ${m[2]}`);
    }
  }
  const untouchedSources = sourceMarkers(lec.notes).filter((ref) => !cited.has(ref));

  const testedFacts = live
    .map((q) => q.lecture_fact)
    .filter((f): f is string => !!f)
    .slice(-80)
    .map((f) => f.slice(0, 200));

  return { topics, untouchedSources, testedFacts };
}

export async function generateCards(lectureId: string, count: number) {
  const lec = (await db.lectures.get(lectureId))!;
  const existing = await db.cards.where({ lectureId }).toArray();
  const { cards } = await api<{ cards: GenCard[] }>("/api/flashcards", {
    notes: lec.notes,
    count,
    avoid: existing.map((c) => c.front.slice(0, 120)),
    course: lec.course,
  });
  if (!(await db.lectures.get(lectureId))) return []; // deleted while the cards were being written
  const now = Date.now();
  const rows: Card[] = cards.map((c, i) => ({ ...c, id: uid(), lectureId, createdAt: now + i, due: now, interval: 0, ease: 2.5, reps: 0, lapses: 0 }));
  await db.cards.bulkAdd(rows);
  return rows;
}

export function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

export const lectureLabel = (l: Lecture) => l.title;

const longJobs = new Set<string>();

/** True while this browser tab is writing it. */
export const isWritingFullGuide = (id: string) => longJobs.has(`fullguide:${id}`);
export const isWritingStory = (id: string) => longJobs.has(`story:${id}`);

/**
 * Streams a long Markdown guide from /api/fullguide. The page shows it from liveKey as it arrives; save() stores the
 * text so far every few seconds. Returns the finished text; throws on failure.
 */
async function streamGuide(liveKey: string, body: unknown, save: (text: string) => Promise<unknown>) {
  let res: Response;
  try {
    res = await fetch("/api/fullguide", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: timeoutSignal(),
    });
  } catch (e) {
    if ((e as Error).name === "TimeoutError") throw new Error("That took too long. Please try again.");
    throw e;
  }
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({ error: `Server error (${res.status})` }));
    throw new Error(data.error || `Server error (${res.status})`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let lastShown = 0;
  let lastSave = Date.now();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
    if (Date.now() - lastShown > 500) {
      lastShown = Date.now();
      setLiveText(liveKey, text);
    }
    if (Date.now() - lastSave > 5000) {
      lastSave = Date.now();
      await save(text);
    }
  }
  const err = text.match(/\[\[ERROR: ([\s\S]*?)\]\]\s*$/);
  if (err) throw new Error(err[1] || "The guide stopped partway. Try again.");
  return text;
}

type LongKind = "fullguide" | "story";
const LONG = {
  fullguide: {
    read: (l: Lecture) => ({ text: l.fullGuide, status: l.fullGuideStatus }),
    save: (p: LongPatch) => ({
      ...("text" in p ? { fullGuide: p.text } : {}),
      ...("status" in p ? { fullGuideStatus: p.status } : {}),
      ...("error" in p ? { fullGuideError: p.error } : {}),
      ...("startedAt" in p ? { fullGuideStartedAt: p.startedAt } : {}),
    }),
    job: { doing: "Writing your full guide", done: "Your full guide is ready", tab: "guide", estimateMs: 150_000 },
    cutOff: "This lecture is very long, so the full guide stopped here. Use the quick review and quizzes for the rest.",
  },
  story: {
    read: (l: Lecture) => ({ text: l.story, status: l.storyStatus }),
    save: (p: LongPatch) => ({
      ...("text" in p ? { story: p.text } : {}),
      ...("status" in p ? { storyStatus: p.status } : {}),
      ...("error" in p ? { storyError: p.error } : {}),
      ...("startedAt" in p ? { storyStartedAt: p.startedAt } : {}),
    }),
    job: { doing: "Writing your lecture story", done: "Your lecture story is ready", tab: "story", estimateMs: 75_000 },
    cutOff: "This lecture is very long, so the story stopped here. The full guide covers every slide.",
  },
};
type LongPatch = { text?: string; status?: Lecture["storyStatus"]; error?: string; startedAt?: number };

/**
 * Writes a long read (the full study guide or the lecture story). It streams in and is saved every
 * moment, so she can watch it appear, switch tabs, and come back.
 * Only one tab writes it (another tab open on the same lecture just watches), and if a rewrite fails
 * the previous finished one comes back instead of being lost.
 */
async function writeLong(kind: LongKind, id: string) {
  const key = `${kind}:${id}`;
  const { read, save, job, cutOff } = LONG[kind];
  if (longJobs.has(key)) return;
  longJobs.add(key);
  try {
    await onlyOneTab(`nursely-${kind}-${id}`, async () => {
      const lec = await db.lectures.get(id);
      if (!lec) return;
      const { tab, ...words } = job;
      beginJob({ key, title: lec.title, ...words, href: `/lecture/${id}?tab=${tab}` });
      const before = read(lec);
      const previous = before.status === "done" ? before.text : undefined;
      const put = (p: LongPatch) => db.lectures.update(id, save(p));
      await put({ text: "", status: "writing", error: undefined, startedAt: Date.now() });
      try {
        const text = await streamGuide(key, { notes: lec.notes, course: lec.course, ...(kind === "story" ? { style: "story" } : {}) }, (t) => put({ text: t }));
        await put({ text: text.replace(/\n*\[\[TRUNCATED\]\]\s*$/, `\n\n> ⚠️ ${cutOff}`), status: "done" });
        endJob(key);
      } catch (e) {
        if (await db.lectures.get(id)) endJob(key, e);
        else dropJob(key);
        await put({ status: "error", error: (e as Error).message, ...(previous ? { text: previous } : {}) });
      } finally {
        setLiveText(key, undefined);
      }
    });
  } finally {
    longJobs.delete(key);
  }
}
export const writeFullGuide = (id: string) => writeLong("fullguide", id);
export const writeStory = (id: string) => writeLong("story", id);

/** Asks the lecture's tutor one question and returns the whole answer. onText gets the answer so far. */
export async function askTutor(notes: string, question: string, onText: (soFar: string) => void) {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ notes, messages: [{ role: "user", content: question }] }),
    signal: timeoutSignal(),
  });
  if (!res.ok || !res.body) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || "The tutor isn't available right now. Please try again in a moment.");
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
    onText(text);
  }
  const err = text.match(/\[Error: ([^\]]*)\]\s*$/);
  if (err || !text.trim()) throw new Error(err?.[1] || "No answer came back. Please try again.");
  return text.trim();
}

// ---------- Class folders ----------

/** Ready lectures in a folder, oldest first (the order they were taught). */
export async function folderLectures(folderId: string) {
  const all = await db.lectures.where({ folderId }).toArray();
  return all.filter((l) => l.status === "ready").sort((a, b) => a.createdAt - b.createdAt);
}

/** The course label most lectures in the folder use, for course-specific prompting. */
export function mainCourse(lectures: Lecture[]) {
  const n = new Map<string, number>();
  for (const l of lectures) n.set(l.course, (n.get(l.course) || 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

const FOLDER_NOTES_BUDGET = 240_000; // stays under the server's MAX_NOTES_CHARS

/** Every lecture's notes under a "# Lecture:" heading, trimmed evenly if the class is huge. */
function combineNotes(lectures: Lecture[]) {
  const per = Math.floor(FOLDER_NOTES_BUDGET / Math.max(lectures.length, 1)) - 200;
  return lectures
    .map((l) => {
      const body = l.notes.length > per ? `${l.notes.slice(0, per)}\n\n[…rest of this lecture left out to fit]` : l.notes;
      return `# Lecture: ${l.title}\n\n${body.replace(/^#\s+.+\n?/, "")}`;
    })
    .join("\n\n---\n\n");
}

const folderGuideJobs = new Set<string>();

export function isWritingFolderGuide(id: string) {
  return folderGuideJobs.has(id);
}

/** Writes the class study guide from every lecture in the folder, streamed in like the full guide (one tab at a time). */
export async function writeFolderGuide(folderId: string) {
  if (folderGuideJobs.has(folderId)) return;
  folderGuideJobs.add(folderId);
  try {
    await onlyOneTab(`nursely-folderguide-${folderId}`, async () => {
      const folder = await db.folders.get(folderId);
      if (!folder) return;
      const key = `folderguide:${folderId}`;
      beginJob({ key, title: folder.name, doing: "Writing your class guide", done: "Your class guide is ready", href: `/folder/${folderId}?tab=guide`, estimateMs: 180_000 });
      const previous = folder.guideStatus === "done" ? { guide: folder.guide, guideLectureIds: folder.guideLectureIds } : undefined;
      try {
        const lectures = await folderLectures(folderId);
        if (!lectures.length) throw new Error("Add at least one finished lecture to this folder first.");
        await db.folders.update(folderId, {
          guide: "",
          guideStatus: "writing",
          guideError: undefined,
          guideStartedAt: Date.now(),
          guideLectureIds: lectures.map((l) => l.id),
        });
        let text = await streamGuide(
          key,
          { notes: combineNotes(lectures), course: mainCourse(lectures), lectureTitles: lectures.map((l) => l.title) },
          (t) => db.folders.update(folderId, { guide: t }),
        );
        text = text.replace(
          /\n*\[\[TRUNCATED\]\]\s*$/,
          "\n\n> ⚠️ This class is very big, so the guide stopped here. Open each lecture's own study guide for the rest.",
        );
        await db.folders.update(folderId, { guide: text, guideStatus: "done" });
        endJob(key);
      } catch (e) {
        if (await db.folders.get(folderId)) endJob(key, e);
        else dropJob(key);
        await db.folders.update(folderId, { guideStatus: "error", guideError: (e as Error).message, ...(previous ?? {}) });
      } finally {
        setLiveText(key, undefined);
      }
    });
  } finally {
    folderGuideJobs.delete(folderId);
  }
}

/** New flashcards for a folder: shared out to the lectures that have the fewest cards. */
export async function generateCardsForLectures(lectureIds: string[], total: number) {
  const counts = await Promise.all(lectureIds.map(async (id) => ({ id, n: await db.cards.where({ lectureId: id }).count() })));
  const targets = counts.sort((a, b) => a.n - b.n).slice(0, 4);
  const each = Math.ceil(total / targets.length);
  for (const t of targets) await generateCards(t.id, each);
}
