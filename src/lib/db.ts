"use client";
import Dexie, { type EntityTable } from "dexie";
import type { Guide, GenQuestion, GenCard } from "./schemas";

// Stored locally in IndexedDB (Dexie) for instant offline-capable studying.
// Ready to sync with a cloud backend (e.g. Firestore) once accounts & AI go live.

export interface Lecture {
  id: string;
  title: string;
  /** True when the student typed the title herself (a retry then keeps it instead of using the AI's title). */
  customTitle?: boolean;
  course: string;
  /** The class folder she put this lecture in (none = loose in the library). */
  folderId?: string;
  createdAt: number;
  status: "processing" | "ready" | "error";
  statusText?: string;
  /** When the current processing step began (keeps the progress bar honest after leaving the page). */
  stepAt?: number;
  /**
   * Parts of a big upload already read, so a retry only redoes what is missing. Cleared once the notes are complete.
   * sig = fingerprint of how the files were split (only reused when it matches); uploadId = what the server gave part 1.
   */
  readParts?: { total: number; notes: Record<number, string>; sig?: string; uploadId?: string };
  notes: string; // transcribed Markdown with [Slide N] markers - the single source of truth
  guide?: Guide;
  /** "writing" until the first set of questions is complete (survives a closed tab, so a retry knows to finish it). */
  firstQuiz?: "writing";
  myNotes?: string; // her own notes
  /** Text she highlighted while studying, oldest first. */
  highlights?: Highlight[];
  photoCount: number;
  /** Long-form study guide (Markdown) covering every slide; written on demand. */
  fullGuide?: string;
  fullGuideStatus?: "writing" | "done" | "error";
  fullGuideStartedAt?: number;
  fullGuideError?: string;
  /** Lecture Story (Markdown): the lecture told in plain, friendly words, with [[Slide 4]] lines where a slide belongs. */
  story?: string;
  storyStatus?: "writing" | "done" | "error";
  storyStartedAt?: number;
  storyError?: string;
  /** What the professor said in class, as she pasted it. Added to the notes once the slides are read. */
  transcript?: string;
}

/** A small picture of a lecture's first page, for the library (null = it has none). */
export interface Cover {
  lectureId: string;
  blob: Blob | null;
}

/** A class folder she names herself (e.g. "NURS 210 Med-Surg II") holding several lectures. */
export interface Folder {
  id: string;
  name: string;
  createdAt: number;
  /** Class study guide (Markdown) written from every lecture in the folder. */
  guide?: string;
  guideStatus?: "writing" | "done" | "error";
  guideStartedAt?: number;
  guideError?: string;
  /** Lecture ids the class guide was written from (to spot new lectures added since). */
  guideLectureIds?: string[];
}

export interface Highlight {
  id: string;
  text: string;
  note?: string;
  /** Where she was reading, e.g. "Study guide". */
  from: string;
  at: number;
}

export interface StoredFile {
  id: string;
  lectureId: string;
  name: string;
  mime: string;
  blob: Blob;
  kind: "document" | "photo";
  addedAt: number;
}

export interface Question extends GenQuestion {
  id: string;
  lectureId: string;
  createdAt: number;
  flagged?: boolean;
}

export interface Attempt {
  id: string;
  kind: "quiz" | "missed" | "review" | "gaps";
  title: string;
  lectureIds: string[];
  questionIds: string[];
  answers: Record<string, number[]>; // question id -> selected option indexes
  correct: Record<string, boolean>;
  startedAt: number;
  finishedAt?: number;
  /** Set when the quiz was started from a class folder (back links return there). */
  folderId?: string;
  /**
   * Set for an exam: no answers, hints or tutor until it is handed in, and `correct` stays empty until then.
   * startedAt = when she tapped Begin (the clock runs from there); marked = questions to come back to.
   */
  exam?: { minutes?: number; startedAt?: number; marked?: string[] };
  /** Present while the quiz's questions are still being written (in the background). questionIds fills up as they arrive. */
  build?: { lectureId: string; count: number; sataCount: number; focus?: string; topics?: string[]; fromNotes?: boolean; /** Exam review: every lecture it covers. */ lectures?: string[]; error?: string };
}

export interface Card extends GenCard {
  id: string;
  lectureId: string;
  createdAt: number;
  due: number;
  interval: number; // days
  ease: number;
  reps: number;
  lapses: number;
  /** Her own note on this card. */
  note?: string;
  /** The tutor's explanation of this card, kept so it is only asked for once. */
  explain?: string;
  /** True when she wrote the card herself. */
  mine?: boolean;
}

export interface ChatMsg {
  id: string;
  lectureId: string;
  role: "user" | "assistant";
  content: string;
  at: number;
}

export interface ExamEvent {
  id: string;
  title: string;
  course: string;
  examDate: string; // YYYY-MM-DD
  lectureIds: string[];
  targetScore: number;
  notes?: string;
  createdAt: number;
}

export interface LearnProgress {
  id: string; // `${lectureId}::${topic}`
  lectureId: string;
  topic: string;
  completed: boolean;
  score: number;
  total: number;
  updatedAt: number;
}

export interface SharedQuizRecord {
  id: string;
  title: string;
  course: string;
  questionCount: number;
  url: string;
  createdAt: number;
}

export const db = new Dexie("nursey") as Dexie & {
  lectures: EntityTable<Lecture, "id">;
  files: EntityTable<StoredFile, "id">;
  questions: EntityTable<Question, "id">;
  attempts: EntityTable<Attempt, "id">;
  cards: EntityTable<Card, "id">;
  chats: EntityTable<ChatMsg, "id">;
  exams: EntityTable<ExamEvent, "id">;
  learnProgress: EntityTable<LearnProgress, "id">;
  sharedQuizzes: EntityTable<SharedQuizRecord, "id">;
  folders: EntityTable<Folder, "id">;
  covers: EntityTable<Cover, "lectureId">;
};

db.version(1).stores({
  lectures: "id, course, createdAt",
  files: "id, lectureId",
  questions: "id, lectureId, topic",
  attempts: "id, startedAt, *lectureIds",
  cards: "id, lectureId, due",
  chats: "id, lectureId, at",
});

db.version(2).stores({
  lectures: "id, course, createdAt",
  files: "id, lectureId",
  questions: "id, lectureId, topic",
  attempts: "id, startedAt, *lectureIds",
  cards: "id, lectureId, due",
  chats: "id, lectureId, at",
  exams: "id, examDate, course, createdAt",
  learnProgress: "id, lectureId, topic",
  sharedQuizzes: "id, createdAt",
});

db.version(3).stores({
  lectures: "id, course, folderId, createdAt",
  files: "id, lectureId",
  questions: "id, lectureId, topic",
  attempts: "id, startedAt, *lectureIds",
  cards: "id, lectureId, due",
  chats: "id, lectureId, at",
  exams: "id, examDate, course, createdAt",
  learnProgress: "id, lectureId, topic",
  sharedQuizzes: "id, createdAt",
  folders: "id, createdAt",
});

// The old built-in sample lecture is gone. This deletes the copy (and its sample exam) from browsers that loaded it.
db.version(4).upgrade(async (tx) => {
  const ids: string[] = (await tx.table("lectures").toArray())
    .filter((l) => l.title === "Cardiac Pharmacology: Diuretics & Heart Failure Safety" && l.notes?.startsWith("# Cardiac Pharmacology: Diuretics & Heart Failure Safety"))
    .map((l) => l.id);
  if (!ids.length) return;
  const questionIds = await tx.table("questions").where("lectureId").anyOf(ids).primaryKeys();
  await tx.table("chats").where("lectureId").anyOf([...ids, ...questionIds.map((q) => `quiz-q:${q}`)]).delete();
  for (const t of ["files", "questions", "cards", "learnProgress"]) await tx.table(t).where("lectureId").anyOf(ids).delete();
  await tx.table("attempts").filter((a) => a.lectureIds.every((id: string) => ids.includes(id))).delete();
  await tx.table("exams").filter((e) => e.title === "Pharmacology Exam 2 — Cardiac & Renal" && e.lectureIds.every((id: string) => ids.includes(id))).delete();
  await tx.table("exams").toCollection().modify((e) => {
    e.lectureIds = e.lectureIds.filter((id: string) => !ids.includes(id));
  });
  await tx.table("lectures").bulkDelete(ids);
});

// Before Dec 14 2026, an AI error filled the student's own lecture with canned "preview" content (cardiac pharm notes,
// guide, questions and cards) under their file's name. This finds those lectures and sets them up to be read for real:
// the uploaded files are still stored, so "Try again" reads them.
const PREVIEW_NOTES = "Preview Mode — AI Engine Not Connected Yet";
const PREVIEW_PHOTO = /\n*## \[Photo \d+\]\nSaved photo \([^)]*\)\. Connect your AI key to transcribe[^\n]*\n?/g;
db.version(5).upgrade(async (tx) => {
  const lectures = await tx.table("lectures").toArray();
  for (const l of lectures) {
    const fakeNotes = typeof l.notes === "string" && l.notes.includes(PREVIEW_NOTES);
    const fakeGuide = typeof l.guide?.overview === "string" && l.guide.overview.startsWith("[Preview Mode");
    const fakePhotos = typeof l.notes === "string" && PREVIEW_PHOTO.test(l.notes);
    PREVIEW_PHOTO.lastIndex = 0;
    if (!fakeNotes && !fakeGuide && !fakePhotos && !("previewMode" in l)) continue;
    if (fakeNotes) {
      const questionIds = await tx.table("questions").where("lectureId").equals(l.id).primaryKeys();
      await tx.table("chats").where("lectureId").anyOf([l.id, ...questionIds.map((q) => `quiz-q:${q}`)]).delete();
      for (const t of ["questions", "cards", "learnProgress"]) await tx.table(t).where("lectureId").equals(l.id).delete();
    }
    await tx.table("lectures").update(l.id, {
      previewMode: undefined,
      ...(fakePhotos && !fakeNotes ? { notes: l.notes.replace(PREVIEW_PHOTO, "\n") } : {}),
      ...(fakeNotes ? { notes: "", readParts: undefined } : {}),
      ...(fakeNotes || fakeGuide ? { guide: undefined, status: "error", statusText: "This lecture still has sample content from when Nursely's AI was offline. Tap Try again to read your file." } : {}),
    });
  }
});

db.version(6).stores({ covers: "lectureId" });

export const uid = () => crypto.randomUUID();

/** Changes the saved highlights in one step, so two quick edits can't overwrite each other. */
async function editHighlights(lectureId: string, change: (list: Highlight[]) => Highlight[]) {
  await db.lectures.where("id").equals(lectureId).modify((l) => {
    l.highlights = change(l.highlights ?? []);
  });
}

export async function addHighlight(lectureId: string, text: string, from: string) {
  await editHighlights(lectureId, (list) => (list.some((h) => h.text === text) ? list : [...list, { id: uid(), text, from, at: Date.now() }]));
}

/** Puts removed highlights back (Undo). */
export async function restoreHighlights(lectureId: string, back: Highlight[]) {
  await editHighlights(lectureId, (list) => [...list, ...back.filter((b) => !list.some((h) => h.id === b.id))].sort((a, b) => a.at - b.at));
}

export async function updateHighlight(lectureId: string, id: string, note: string) {
  await editHighlights(lectureId, (list) => list.map((h) => (h.id === id ? { ...h, note: note.trim() || undefined } : h)));
}

export async function deleteHighlight(lectureId: string, id: string) {
  await editHighlights(lectureId, (list) => list.filter((h) => h.id !== id));
}

/** A flashcard she wrote herself. It joins the lecture's deck and is due right away. */
export async function addOwnCard(lectureId: string, front: string, back: string) {
  const now = Date.now();
  await db.cards.add({
    id: uid(), lectureId, front: front.trim(), back: back.trim(), topic: "My cards", source: "Made by you",
    createdAt: now, due: now, interval: 0, ease: 2.5, reps: 0, lapses: 0, mine: true,
  });
}

export async function createFolder(name: string) {
  const id = uid();
  await db.folders.add({ id, name: name.trim() || "New class", createdAt: Date.now() });
  return id;
}

/** Deletes the folder only. Its lectures stay in the library, just not in a folder. */
export async function deleteFolder(id: string) {
  await db.transaction("rw", [db.folders, db.lectures], async () => {
    await db.lectures.where({ folderId: id }).modify((l) => {
      delete l.folderId;
    });
    await db.folders.delete(id);
  });
}

export async function moveLecture(lectureId: string, folderId: string | undefined) {
  await db.lectures.update(lectureId, { folderId: folderId || undefined });
}

export async function deleteLecture(id: string) {
  await db.transaction("rw", [db.lectures, db.files, db.covers, db.questions, db.cards, db.chats, db.learnProgress, db.exams], async () => {
    await db.lectures.delete(id);
    // Exams that listed it would otherwise try to quiz a lecture that's gone.
    await db.exams.toCollection().modify((e) => {
      if (e.lectureIds?.includes(id)) e.lectureIds = e.lectureIds.filter((x) => x !== id);
    });
    await db.files.where({ lectureId: id }).delete();
    await db.covers.delete(id);
    // "Ask about this question" chats are stored under "quiz-q:<questionId>".
    const questionIds = await db.questions.where({ lectureId: id }).primaryKeys();
    await db.chats.where("lectureId").anyOf(questionIds.map((q) => `quiz-q:${q}`)).delete();
    await db.questions.where({ lectureId: id }).delete();
    await db.cards.where({ lectureId: id }).delete();
    await db.chats.where({ lectureId: id }).delete();
    await db.learnProgress.where({ lectureId: id }).delete();
  });
}

/** Per-question history: has she answered it, and did she get it right last time. */
export async function questionHistory(lectureIds?: string[]) {
  const attempts = lectureIds
    ? await db.attempts.where("lectureIds").anyOf(lectureIds).toArray()
    : await db.attempts.toArray();
  attempts.sort((a, b) => a.startedAt - b.startedAt);
  const last = new Map<string, boolean>();
  const seen = new Map<string, number>();
  for (const a of attempts) {
    for (const [qid, ok] of Object.entries(a.correct)) {
      last.set(qid, ok);
      seen.set(qid, (seen.get(qid) || 0) + 1);
    }
  }
  return { last, seen };
}

/** Topic mastery for one lecture: % correct of latest answers per topic. */
export async function topicStats(lectureId: string) {
  const qs = await db.questions.where({ lectureId }).filter((q) => !q.flagged).toArray();
  const { last } = await questionHistory([lectureId]);
  const map = new Map<string, { total: number; answered: number; right: number }>();
  for (const q of qs) {
    const t = map.get(q.topic) || { total: 0, answered: 0, right: 0 };
    t.total++;
    if (last.has(q.id)) {
      t.answered++;
      if (last.get(q.id)) t.right++;
    }
    map.set(q.topic, t);
  }
  return map;
}
