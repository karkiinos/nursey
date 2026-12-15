"use client";
import { db, uid, questionHistory, topicStats, type Attempt, type Card, type Question } from "./db";
import { generateQuestions, onlyOneTab, shuffle } from "./client";

/**
 * Pick questions the way a good question bank does: never-answered first,
 * then ones she got wrong, then the ones she's seen least. Generates new
 * ones when the bank runs low, so a lecture doesn't repeat for a long time.
 */
async function pick(lectureId: string, count: number, sataCount: number, opts: { focus?: string; topics?: string[] }) {
  const all = (await db.questions.where({ lectureId }).toArray()).filter(
    (q) => !q.flagged && (!opts.topics?.length || opts.topics.includes(q.topic)),
  );
  const { last, seen } = await questionHistory([lectureId]);
  const fresh = all.filter((q) => !seen.has(q.id));
  // With a typed focus we always write new questions for it.
  const need = opts.focus ? count : Math.max(0, count - fresh.length);
  let created: Question[] = [];
  if (need > 0) {
    const sata = Math.min(need, Math.round((sataCount / count) * need));
    created = await generateQuestions(lectureId, need, sata, opts);
  }
  if (opts.focus) return created.slice(0, count);
  const score = (q: Question) => (!seen.has(q.id) ? 0 : last.get(q.id) === false ? 1 : 2 + (seen.get(q.id) || 0));
  const pool = [...created, ...shuffle(all).sort((a, b) => score(a) - score(b))];
  const unique = Array.from(new Map(pool.map((q) => [q.id, q])).values());
  const sata = unique.filter((q) => q.type === "sata").slice(0, sataCount);
  const mc = unique.filter((q) => q.type === "mc").slice(0, count - sata.length);
  const chosen = [...sata, ...mc];
  // Top up if one type ran short.
  for (const q of unique) if (chosen.length < count && !chosen.includes(q)) chosen.push(q);
  return shuffle(chosen);
}

async function makeAttempt(kind: Attempt["kind"], title: string, lectureIds: string[], qs: Question[], folderId?: string) {
  if (!qs.length) throw new Error("No questions available yet.");
  const id = uid();
  await db.attempts.add({
    id,
    kind,
    title,
    lectureIds,
    questionIds: qs.map((q) => q.id),
    answers: {},
    correct: {},
    startedAt: Date.now(),
    ...(folderId ? { folderId } : {}),
  });
  return id;
}

/**
 * Creates the quiz right away and writes its questions in the background, so
 * she lands on the quiz screen (with a progress bar) instantly and can leave
 * and come back while it builds. The build lives in this module, not in a
 * component, so switching tabs or pages inside the app doesn't stop it.
 */
export async function startQuiz(lectureId: string, count: number, sataCount: number, opts: { focus?: string; topics?: string[] } = {}) {
  const lec = (await db.lectures.get(lectureId))!;
  const label = opts.focus ? `Focus: ${opts.focus}` : opts.topics?.length ? `Topics: ${opts.topics.join(", ")}` : lec.title;
  const id = uid();
  await db.attempts.add({
    id,
    kind: opts.topics?.length ? "gaps" : "quiz",
    title: label,
    lectureIds: [lectureId],
    questionIds: [],
    answers: {},
    correct: {},
    startedAt: Date.now(),
    build: { lectureId, count, sataCount, focus: opts.focus, topics: opts.topics },
  });
  void buildQuiz(id);
  return id;
}

const buildJobs = new Set<string>();

/** True while this browser tab is writing questions for the quiz. */
export function isBuildingQuiz(id: string) {
  return buildJobs.has(id);
}

/**
 * Writes (or resumes writing) a quiz's questions. Safe to call twice, in one tab or several:
 * only one build runs, so the student is never charged twice for the same quiz.
 */
export async function buildQuiz(id: string) {
  if (buildJobs.has(id)) return;
  buildJobs.add(id); // before any await, so two quick calls can't both get through
  try {
    await onlyOneTab(`nursely-quiz-${id}`, async () => {
      const a = await db.attempts.get(id);
      if (!a?.build) return;
      const { error: _old, ...build } = a.build;
      void _old;
      await db.attempts.update(id, { build, startedAt: Date.now() });
      try {
        const qs = await pick(build.lectureId, build.count, build.sataCount, { focus: build.focus, topics: build.topics });
        if (!qs.length) throw new Error("No questions available yet.");
        await db.attempts.update(id, { questionIds: qs.map((q) => q.id), build: undefined, startedAt: Date.now() });
      } catch (e) {
        await db.attempts.update(id, { build: { ...build, error: (e as Error).message } });
      }
    });
  } finally {
    buildJobs.delete(id);
  }
}

/** Replay only the questions she missed (latest answer wrong). */
export async function startMissed(lectureIds: string[], fromAttemptId?: string, folderId?: string) {
  let ids: string[];
  if (fromAttemptId) {
    const a = (await db.attempts.get(fromAttemptId))!;
    ids = Object.entries(a.correct).filter(([, ok]) => !ok).map(([q]) => q);
  } else {
    const { last } = await questionHistory(lectureIds);
    ids = [...last.entries()].filter(([, ok]) => !ok).map(([q]) => q);
  }
  const qs = (await db.questions.bulkGet(ids)).filter((q): q is Question => !!q && !q.flagged && lectureIds.includes(q.lectureId));
  return makeAttempt("missed", "Missed questions", lectureIds, shuffle(qs), folderId);
}

/** Quiz only the topics that aren't solid yet (<75% right, or not tried). */
export async function weakTopics(lectureId: string) {
  const lec = (await db.lectures.get(lectureId))!;
  const stats = await topicStats(lectureId);
  const names = new Set([...(lec.guide?.topics.map((t) => t.name) || []), ...stats.keys()]);
  return [...names].filter((t) => {
    const s = stats.get(t);
    return !s || s.answered === 0 || s.right / s.answered < 0.75;
  });
}

/** Exam review: one quiz spread across several lectures. */
export async function startExamReview(lectureIds: string[], count: number, title: string, folderId?: string) {
  // Skip lectures deleted since the exam was set up (otherwise the review fails after paying for the others).
  lectureIds = (await db.lectures.bulkGet(lectureIds)).filter((l) => !!l).map((l) => l!.id);
  if (!lectureIds.length) throw new Error("This exam has no lectures left. Link a lecture to it first.");
  const per = Math.ceil(count / lectureIds.length);
  const chosen: Question[] = [];
  for (const id of lectureIds) {
    const qs = await pick(id, per, Math.round(per * 0.3), {});
    chosen.push(...qs);
  }
  return makeAttempt("review", title || "Exam review", lectureIds, shuffle(chosen).slice(0, count), folderId);
}

export function isCorrect(q: Question, selected: number[]) {
  const right = q.options.map((o, i) => (o.correct ? i : -1)).filter((i) => i >= 0);
  return right.length === selected.length && right.every((i) => selected.includes(i));
}

// ---------- Flashcards: SM-2 style spaced repetition (Anki-like) ----------
export type Grade = "again" | "hard" | "good" | "easy";
const DAY = 86_400_000;

export function schedule(c: Card, g: Grade): Partial<Card> {
  const now = Date.now();
  if (g === "again") {
    return { due: now + 10 * 60_000, interval: 0, ease: Math.max(1.3, c.ease - 0.2), lapses: c.lapses + 1, reps: c.reps + 1 };
  }
  let interval: number;
  let ease = c.ease;
  if (c.interval === 0) interval = g === "hard" ? 1 : g === "good" ? 1 : 4;
  // Always at least a day longer than last time: with a low ease, rounding used to keep a card at 1 day forever.
  else if (g === "hard") interval = Math.max(c.interval + 1, Math.round(c.interval * 1.2));
  else if (g === "good") interval = Math.max(c.interval + 1, Math.round(c.interval * ease));
  else interval = Math.max(c.interval + 2, Math.round(c.interval * ease * 1.3));
  if (g === "hard") ease = Math.max(1.3, ease - 0.15);
  if (g === "easy") ease += 0.15;
  return { due: now + interval * DAY, interval, ease, reps: c.reps + 1 };
}

export function previewIntervals(c: Card) {
  const fmt = (d: number) => (d <= 0 ? "10 min" : d === 1 ? "1 day" : `${d} days`);
  return {
    again: "10 min",
    hard: fmt(schedule(c, "hard").interval!),
    good: fmt(schedule(c, "good").interval!),
    easy: fmt(schedule(c, "easy").interval!),
  };
}
