"use client";
import { db, uid, type Lecture, type Question, type Card } from "./db";
import { buildParts, fileProblem } from "./uploadParts";
import type { Guide, GenQuestion, GenCard, Coverage } from "./schemas";

export async function api<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({
    error:
      res.status === 413 ? "That file is too big to send. Save it as a PDF and try again."
      : res.status === 504 ? "That took too long. Please try again."
      : `Server error (${res.status}). Please try again.`,
  }));
  if (!res.ok) throw new Error(data.error || `Server error (${res.status})`);
  return data as T;
}

const IMG_MAX = 1600;

/** Shrinks photos/screenshots before upload (fast, cheap, works with phone camera shots). */
export async function prepareImage(file: File): Promise<{ blob: Blob; name: string; mime: string }> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, IMG_MAX / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob: Blob = await new Promise((r) => canvas.toBlob((b) => r(b!), "image/jpeg", 0.85));
    return { blob, name: file.name.replace(/\.\w+$/, "") + ".jpg", mime: "image/jpeg" };
  } catch {
    return { blob: file, name: file.name, mime: file.type || "application/octet-stream" };
  }
}

export function isImage(f: File) {
  return f.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(f.name);
}

const PARTS_AT_ONCE = 4;
const MAX_NOTES_CHARS = 250_000; // same limit as the server (ratelimit.ts)

/** Reads a whole upload, part by part, and joins the notes in order. Finished parts are kept if another fails. */
async function readFiles(id: string, files: { blob: Blob; name: string; mime: string }[]) {
  const parts = await buildParts(files);
  const saved = (await db.lectures.get(id))?.readParts;
  const notes: Record<number, string> = saved?.total === parts.length ? { ...saved.notes } : {};
  const todo = parts.map((_, i) => i).filter((i) => !notes[i]);
  let failed: unknown;
  const worker = async () => {
    for (let i = todo.shift(); i !== undefined && !failed; i = todo.shift()) {
      try {
        notes[i] = (await api<{ notes: string }>("/api/extract", { files: parts[i], part: i, parts: parts.length })).notes;
        if (parts.length > 1) await db.lectures.update(id, { readParts: { total: parts.length, notes: { ...notes } } });
      } catch (e) {
        failed ??= e;
      }
    }
  };
  await Promise.all(Array.from({ length: PARTS_AT_ONCE }, worker));
  if (failed) throw failed;

  const title = notes[0].match(/^#\s+(.+)$/m)?.[1]?.trim() || "Untitled lecture";
  const joined = parts.map((_, i) => (i ? notes[i].replace(/^\s*#\s+.+\n?/, "") : notes[i]).trim()).join("\n\n");
  if (joined.length > MAX_NOTES_CHARS) throw new Error("This is too much for one lecture. Delete it and upload it as two or more smaller ones.");
  return { notes: joined, title };
}

async function setStatus(id: string, statusText: string) {
  await db.lectures.update(id, { statusText, stepAt: Date.now() });
}

// One worker per lecture, in this tab or any other, so a student never spends their AI allowance twice on the same quiz.
const workingHere = new Set<string>();
const lockName = (id: string) => `nursely-lecture-${id}`;

async function workOn(id: string, job: () => Promise<void>) {
  if (workingHere.has(id)) return;
  workingHere.add(id);
  try {
    if (navigator.locks) {
      await navigator.locks.request(lockName(id), { ifAvailable: true }, async (lock) => {
        if (lock) await job();
      });
    } else await job();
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
  const id = uid();
  const prepared = await Promise.all(
    files.map(async (f) => (isImage(f) ? { ...(await prepareImage(f)), photo: true } : { blob: f as Blob, name: f.name, mime: f.type, photo: false })),
  );
  const photoCount = prepared.filter((p) => p.photo).length;
  await db.lectures.add({
    id,
    title: title || files[0]?.name.replace(/\.\w+$/, "") || "New lecture",
    course: course || "Med-Surg",
    ...(folderId ? { folderId } : {}),
    createdAt: Date.now(),
    status: "processing",
    statusText: "Reading your nursing lecture (slides, tables & photos)…",
    stepAt: Date.now(),
    notes: "",
    photoCount,
  });
  for (const p of prepared) {
    await db.files.add({ id: uid(), lectureId: id, name: p.name, mime: p.mime, blob: p.blob, kind: p.photo ? "photo" : "document", addedAt: Date.now() });
  }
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
    const lec = (await db.lectures.get(id))!;
    await db.lectures.update(id, { status: "processing", statusText: lec.notes ? "Picking up where it stopped…" : "Reading your lecture…", stepAt: Date.now() });
    const files = (await db.files.where({ lectureId: id }).toArray()).sort((a, b) => a.addedAt - b.addedAt);
    try {
      await processLecture(id, files, lec.title);
    } catch (e) {
      await db.lectures.update(id, { status: "error", statusText: (e as Error).message });
    }
  });
}

export async function buildGuide(id: string) {
  const lec = (await db.lectures.get(id))!;
  const { guide } = await api<{ guide: Guide }>("/api/guide", { notes: lec.notes, course: lec.course });
  await db.lectures.update(id, { guide });
}

/** Adds photos/screenshots to an existing lecture: they are read and appended to the notes. */
export async function addPhotos(id: string, files: File[]) {
  const lec = (await db.lectures.get(id))!;
  const prepared = await Promise.all(files.map(prepareImage));
  const start = (lec.photoCount || 0) + 1;
  for (const p of prepared) {
    await db.files.add({ id: uid(), lectureId: id, name: p.name, mime: p.mime, blob: p.blob, kind: "photo", addedAt: Date.now() });
  }
  await db.lectures.update(id, { photoCount: start - 1 + prepared.length });
  const read: string[] = [];
  for (const part of await buildParts(prepared, start)) {
    const { notes } = await api<{ notes: string }>("/api/extract", { files: part, photoStart: start });
    read.push(notes.replace(/^#\s+.+\n?/m, "").trim());
  }
  const added = read.join("\n\n");
  await db.lectures.update(id, { notes: `${lec.notes.trim()}\n\n${added}\n` });
  await buildGuide(id);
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
  const res = await fetch("/api/fullguide", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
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
 */
export async function writeFullGuide(id: string) {
  if (fullGuideJobs.has(id)) return;
  fullGuideJobs.add(id);
  const lec = (await db.lectures.get(id))!;
  await db.lectures.update(id, { fullGuide: "", fullGuideStatus: "writing", fullGuideError: undefined, fullGuideStartedAt: Date.now() });
  try {
    let text = await streamGuide({ notes: lec.notes, course: lec.course }, (t) => db.lectures.update(id, { fullGuide: t }));
    text = text.replace(
      /\n*\[\[TRUNCATED\]\]\s*$/,
      "\n\n> ⚠️ This lecture is very long, so the full guide stopped here. Use the quick review and quizzes for the rest.",
    );
    await db.lectures.update(id, { fullGuide: text, fullGuideStatus: "done" });
  } catch (e) {
    await db.lectures.update(id, { fullGuideStatus: "error", fullGuideError: (e as Error).message });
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

/** Writes the class study guide from every lecture in the folder, streamed in like the full guide. */
export async function writeFolderGuide(folderId: string) {
  if (folderGuideJobs.has(folderId)) return;
  folderGuideJobs.add(folderId);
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
    await db.folders.update(folderId, { guideStatus: "error", guideError: (e as Error).message });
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
