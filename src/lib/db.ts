"use client";
import Dexie, { type EntityTable } from "dexie";
import type { Guide, GenQuestion, GenCard } from "./schemas";
import { SAMPLE_CARDS, SAMPLE_GUIDE, SAMPLE_LECTURE_NOTES, SAMPLE_QUESTIONS } from "./demo";

// Stored locally in IndexedDB (Dexie) for instant offline-capable studying.
// Ready to sync with a cloud backend (e.g. Firestore) once accounts & AI go live.

export interface Lecture {
  id: string;
  title: string;
  course: string;
  /** The class folder she put this lecture in (none = loose in the library). */
  folderId?: string;
  createdAt: number;
  status: "processing" | "ready" | "error";
  statusText?: string;
  notes: string; // transcribed Markdown with [Slide N] markers - the single source of truth
  guide?: Guide;
  myNotes?: string; // her own notes
  photoCount: number;
  previewMode?: boolean;
  /** Long-form study guide (Markdown) covering every slide; written on demand. */
  fullGuide?: string;
  fullGuideStatus?: "writing" | "done" | "error";
  fullGuideStartedAt?: number;
  fullGuideError?: string;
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
  /** Present while the quiz's questions are still being written (in the background). */
  build?: { lectureId: string; count: number; sataCount: number; focus?: string; topics?: string[]; error?: string };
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

export const uid = () => crypto.randomUUID();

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
  await db.transaction("rw", [db.lectures, db.files, db.questions, db.cards, db.chats, db.learnProgress], async () => {
    await db.lectures.delete(id);
    await db.files.where({ lectureId: id }).delete();
    // "Ask about this question" chats are stored under "quiz-q:<questionId>".
    const questionIds = await db.questions.where({ lectureId: id }).primaryKeys();
    await db.chats.where("lectureId").anyOf(questionIds.map((q) => `quiz-q:${q}`)).delete();
    await db.questions.where({ lectureId: id }).delete();
    await db.cards.where({ lectureId: id }).delete();
    await db.chats.where({ lectureId: id }).delete();
    await db.learnProgress.where({ lectureId: id }).delete();
  });
}

/** Loads a complete, medically accurate sample nursing lecture for instant exploration. */
export async function seedSampleLecture(): Promise<string> {
  const existing = (await db.lectures.toArray()).find(
    (l) => l.title === "Cardiac Pharmacology: Diuretics & Heart Failure Safety",
  );
  if (existing) {
    // Auto-upgrade legacy sample lectures in IndexedDB to the new clinical guide & 10-question bank.
    if (!existing.guide?.at_a_glance) {
      const now = Date.now();
      await db.lectures.update(existing.id, { notes: SAMPLE_LECTURE_NOTES, guide: SAMPLE_GUIDE });
      await db.questions.where({ lectureId: existing.id }).delete();
      await db.questions.bulkAdd(
        SAMPLE_QUESTIONS.map((q) => ({ ...q, id: uid(), lectureId: existing.id, createdAt: now })),
      );
      await db.cards.where({ lectureId: existing.id }).delete();
      await db.cards.bulkAdd(
        SAMPLE_CARDS.map((c) => ({ ...c, id: uid(), lectureId: existing.id, ease: 2.5, interval: 0, reps: 0, lapses: 0, due: now, createdAt: now })),
      );
    }
    return existing.id;
  }

  const id = uid();
  const now = Date.now();
  await db.lectures.add({
    id,
    title: "Cardiac Pharmacology: Diuretics & Heart Failure Safety",
    course: "Pharmacology",
    createdAt: now,
    status: "ready",
    notes: SAMPLE_LECTURE_NOTES,
    guide: SAMPLE_GUIDE,
    myNotes: "Prof emphasized: memorize K+ normal 3.5–5.0, Furosemide IV push max 20 mg/min, and spironolactone + salt substitutes trap for Exam 2!",
    photoCount: 0,
    previewMode: true,
  });

  await db.questions.bulkAdd(
    SAMPLE_QUESTIONS.map((q, i) => ({
      ...q,
      id: uid(),
      lectureId: id,
      createdAt: now + i,
    })),
  );

  await db.cards.bulkAdd(
    SAMPLE_CARDS.map((c, i) => ({
      ...c,
      id: uid(),
      lectureId: id,
      createdAt: now + i,
      due: now,
      interval: 0,
      ease: 2.5,
      reps: 0,
      lapses: 0,
    })),
  );

  const examCount = await db.exams.count();
  if (examCount === 0) {
    const inSixDays = new Date(Date.now() + 6 * 86_400_000).toISOString().slice(0, 10);
    await db.exams.add({
      id: uid(),
      title: "Pharmacology Exam 2 — Cardiac & Renal",
      course: "Pharmacology",
      examDate: inSixDays,
      lectureIds: [id],
      targetScore: 88,
      notes: "Focus heavily on loop vs. K+-sparing diuretics, digoxin toxicity cues, and delegation.",
      createdAt: now,
    });
  }

  return id;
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
