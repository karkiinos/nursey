"use client";
import { db, uid, type Lecture, type Question, type Card } from "./db";
import { buildParts, fileProblem, partsSig, MAX_TOTAL_UPLOAD_BYTES, type UploadPart } from "./uploadParts";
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

/** Full pipeline for a new lecture: store files -> transcribe -> study guide -> first quiz + flashcards. */
export async function createLecture(files: File[], course: string, title?: string, folderId?: string) {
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
  void workOn(id, async () => {
    try {
      await processLecture(id, prepared, title);
    } catch (e) {
      await db.lectures.update(id, { status: "error", statusText: (e as Error).message });
    }
  });
  return id;
}

async function processLecture(id: string, prepared: { blob: Blob; name: string; mime: string }[], title?: string) {
  let lec = (await db.lectures.get(id))!;
  if (!lec.notes) {
    const { notes, title: aiTitle } = await readFiles(id, prepared);
    await db.lectures.update(id, { notes, title: title || aiTitle, readParts: undefined });
    lec = (await db.lectures.get(id))!;
  }
  if (!lec.guide) {
    await setStatus(id, "Writing your nursing study guide (meds, labs & red flags)…");
    await buildGuide(id);
  }
  await setStatus(id, "Writing your NCLEX-style quiz and flashcards…");
  const [qCount, cCount] = await Promise.all([db.questions.where({ lectureId: id }).count(), db.cards.where({ lectureId: id }).count()]);
  // Let both finish even if one fails, so a retry only redoes the part that is missing.
  const results = await Promise.allSettled([qCount ? null : generateQuestions(id, 10, 3), cCount ? null : generateCards(id, 25)]);
  const failed = results.find((r) => r.status === "rejected");
  if (failed) throw failed.reason;
  await db.lectures.update(id, { status: "ready", statusText: undefined });
}

/** Resume a lecture whose processing failed or was interrupted (e.g. the tab was closed). */
export async function retryLecture(id: string) {
  await workOn(id, async () => {
    const lec = await db.lectures.get(id);
    if (!lec) return;
    await db.lectures.update(id, { status: "processing", statusText: lec.notes ? "Picking up where it stopped…" : "Reading your lecture…", stepAt: Date.now() });
    const files = (await db.files.where({ lectureId: id }).toArray()).sort((a, b) => a.addedAt - b.addedAt);
    try {
      // A title the student typed stays; otherwise the AI's title (from the slides) replaces the file name.
      await processLecture(id, files, lec.customTitle ? lec.title : undefined);
    } catch (e) {
      await db.lectures.update(id, { status: "error", statusText: (e as Error).message });
    }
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

export async function generateQuestions(lectureId: string, count: number, sataCount: number, opts: { focus?: string; topics?: string[] } = {}) {
  const out: Question[] = [];
  let left = count;
  let sataLeft = sataCount;
  while (left > 0) {
    const n = Math.min(20, left);
    const s = Math.min(sataLeft, Math.round((sataCount / count) * n));
    out.push(...(await generateBatch(lectureId, n, s, opts)));
    left -= n;
    sataLeft -= s;
  }
  return out;
}

async function generateBatch(lectureId: string, count: number, sataCount: number, opts: { focus?: string; topics?: string[] }) {
  const lec = (await db.lectures.get(lectureId))!;
  const existing = await db.questions.where({ lectureId }).toArray();
  const { questions } = await api<{ questions: GenQuestion[] }>("/api/quiz", {
    notes: lec.notes,
    count,
    sataCount,
    focus: opts.focus,
    topics: opts.topics,
    avoidStems: existing.slice(-120).map((q) => q.stem.slice(0, 220)),
    course: lec.course,
    coverage: buildCoverage(lec, existing),
  });
  if (!(await db.lectures.get(lectureId))) return []; // deleted while the questions were being written
  const now = Date.now();
  const rows: Question[] = questions.map((q, i) => ({ ...q, options: shuffle(q.options), id: uid(), lectureId, createdAt: now + i }));
  await db.questions.bulkAdd(rows);
  return rows;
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
    for (const m of text.matchAll(/\b(Slide|Page|Photo)s?\s+(\d+)/gi)) {
      cited.add(`${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} ${m[2]}`);
    }
  }
  const untouchedSources: string[] = [];
  for (const m of lec.notes.matchAll(/^##\s*\[(Slide|Page|Photo)\s+(\d+)\]/gim)) {
    const ref = `${m[1]} ${m[2]}`;
    if (!cited.has(ref) && !untouchedSources.includes(ref)) untouchedSources.push(ref);
  }

  const testedFacts = live
    .map((q) => q.lecture_fact)
    .filter((f): f is string => !!f)
    .slice(-80)
    .map((f) => f.slice(0, 200));

  return { topics, untouchedSources: untouchedSources.slice(0, 40), testedFacts };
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

const fullGuideJobs = new Set<string>();

/** True while this browser tab is writing the full study guide for the lecture. */
export function isWritingFullGuide(id: string) {
  return fullGuideJobs.has(id);
}

/**
 * Streams a long Markdown guide from /api/fullguide, calling save() with the
 * text so far every moment. Returns the finished text; throws on failure.
 */
async function streamGuide(body: unknown, save: (text: string) => Promise<unknown>) {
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
  let lastSave = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
    if (Date.now() - lastSave > 700) {
      lastSave = Date.now();
      await save(text);
    }
  }
  const err = text.match(/\[\[ERROR: ([\s\S]*?)\]\]\s*$/);
  if (err) throw new Error(err[1] || "The guide stopped partway. Try again.");
  return text;
}

/**
 * Writes the full (long-form) study guide. It streams in and is saved every
 * moment, so she can watch it appear, switch tabs, and come back.
 * Only one tab writes it (another tab open on the same lecture just watches), and if a rewrite fails
 * the previous finished guide comes back instead of being lost.
 */
export async function writeFullGuide(id: string) {
  if (fullGuideJobs.has(id)) return;
  fullGuideJobs.add(id);
  try {
    await onlyOneTab(`nursely-fullguide-${id}`, async () => {
      const lec = await db.lectures.get(id);
      if (!lec) return;
      const previous = lec.fullGuideStatus === "done" ? lec.fullGuide : undefined;
      await db.lectures.update(id, { fullGuide: "", fullGuideStatus: "writing", fullGuideError: undefined, fullGuideStartedAt: Date.now() });
      try {
        let text = await streamGuide({ notes: lec.notes, course: lec.course }, (t) => db.lectures.update(id, { fullGuide: t }));
        text = text.replace(
          /\n*\[\[TRUNCATED\]\]\s*$/,
          "\n\n> ⚠️ This lecture is very long, so the full guide stopped here. Use the quick review and quizzes for the rest.",
        );
        await db.lectures.update(id, { fullGuide: text, fullGuideStatus: "done" });
      } catch (e) {
        await db.lectures.update(id, {
          fullGuideStatus: "error",
          fullGuideError: (e as Error).message,
          ...(previous ? { fullGuide: previous } : {}),
        });
      }
    });
  } finally {
    fullGuideJobs.delete(id);
  }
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
          { notes: combineNotes(lectures), course: mainCourse(lectures), lectureTitles: lectures.map((l) => l.title) },
          (t) => db.folders.update(folderId, { guide: t }),
        );
        text = text.replace(
          /\n*\[\[TRUNCATED\]\]\s*$/,
          "\n\n> ⚠️ This class is very big, so the guide stopped here. Open each lecture's own study guide for the rest.",
        );
        await db.folders.update(folderId, { guide: text, guideStatus: "done" });
      } catch (e) {
        await db.folders.update(folderId, { guideStatus: "error", guideError: (e as Error).message, ...(previous ?? {}) });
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
