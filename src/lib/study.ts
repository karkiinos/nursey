"use client";
import { db, uid, questionHistory, topicStats, type Attempt, type Card, type Question } from "./db";
import { firstQuestionsComing, generateQuestions, onlyOneTab, shuffle } from "./client";
import { beginJob, dropJob, endJob, jobReady } from "./jobs";
import { newQuestionsAllowed } from "./plans";

/**
 * Fills a quiz a few questions at a time, so the student can start on the first ones while the rest are written.
 * Same order of preference as pick(): never-answered questions, then new ones, then ones seen before.
 */
async function fillQuiz(id: string, build: NonNullable<Attempt["build"]>) {
  const { lectureId, count, sataCount, focus, topics, fromNotes } = build;
  // A typed focus, or a quiz on her own notes, always gets new questions.
  const onlyNew = !!focus || !!fromNotes;
  const inScope = (q: Question) => !q.flagged && (!topics?.length || topics.includes(q.topic));

  /** Adds questions up to the quiz's size. keepMix = don't go over the number of SATA (or multiple choice) she asked for. */
  const add = (pool: Question[], keepMix: boolean) =>
    db.transaction("rw", [db.attempts, db.questions], async () => {
      const a = await db.attempts.get(id);
      if (!a || a.finishedAt) return 0; // discarded or ended early
      const have = (await db.questions.bulkGet(a.questionIds)).filter((q): q is Question => !!q);
      const room = { sata: sataCount, mc: count - sataCount };
      for (const q of have) room[q.type]--;
      const chosen: Question[] = [];
      for (const q of pool) {
        if (a.questionIds.length + chosen.length >= count) break;
        if (a.questionIds.includes(q.id) || (keepMix && room[q.type] <= 0)) continue;
        room[q.type]--;
        chosen.push(q);
      }
      if (chosen.length) {
        await db.attempts.update(id, {
          questionIds: [...a.questionIds, ...chosen.map((q) => q.id)],
          // The clock starts with the first questions; later ones must not move it (the tutor chat is tied to it).
          ...(a.questionIds.length ? {} : { startedAt: Date.now() }),
        });
        // An exam opens once every question is written, so the clock is fair.
        if (!a.exam) jobReady(`quiz:${id}`);
      }
      return count - a.questionIds.length - chosen.length;
    });
  const fresh = async () => {
    const { seen } = await questionHistory([lectureId]);
    return shuffle((await db.questions.where({ lectureId }).toArray()).filter((q) => inScope(q) && !seen.has(q.id)));
  };

  let left = await add(onlyNew ? [] : await fresh(), true);
  if (!onlyNew) {
    // A lecture that was just uploaded is still getting its first questions: use those instead of paying for another set.
    while (left > 0 && (await firstQuestionsComing(lectureId))) {
      await new Promise((r) => setTimeout(r, 1000));
      left = await add(await fresh(), true);
    }
    left = await add(await fresh(), false);
  }
  if (left > 0) {
    // Free stops at its question bank; after that the quiz is filled with ones she has seen.
    const write = Math.min(left, await newQuestionsAllowed(await db.questions.where({ lectureId }).count()));
    const sata = Math.min(write, Math.round((sataCount / count) * write));
    let gone = false;
    if (write > 0) await generateQuestions(lectureId, write, sata, { focus, topics, fromNotes }, async (rows) => {
      await add(shuffle(rows), false);
      const a = await db.attempts.get(id);
      gone = !a || !!a.finishedAt;
      if (gone) throw new Error("Discarded"); // stops the batches that haven't started
    }).catch((e) => {
      if (!gone) throw e;
    });
    if (gone) return;
    if (!onlyNew) {
      const { last, seen } = await questionHistory([lectureId]);
      const score = (q: Question) => (last.get(q.id) === false ? 0 : 1 + (seen.get(q.id) || 0));
      const all = (await db.questions.where({ lectureId }).toArray()).filter(inScope);
      await add(shuffle(all).sort((a, b) => score(a) - score(b)), false);
    }
  }
}

/** Adds questions to a quiz that is still being built. False when she discarded or ended it. */
async function append(id: string, qs: Question[]) {
  return db.transaction("rw", db.attempts, async () => {
    const a = await db.attempts.get(id);
    if (!a || a.finishedAt) return false;
    const fresh = qs.map((q) => q.id).filter((q) => !a.questionIds.includes(q));
    if (fresh.length) {
      await db.attempts.update(id, { questionIds: [...a.questionIds, ...fresh], ...(a.questionIds.length ? {} : { startedAt: Date.now() }) });
      if (!a.exam) jobReady(`quiz:${id}`);
    }
    return true;
  });
}

/**
 * Fills an exam review: an even share from each lecture. Questions she has never seen go in at once, mixed together,
 * so she can start; then new ones are written for the lectures that are short, and older ones fill any gap.
 */
async function fillReview(id: string, build: NonNullable<Attempt["build"]>) {
  const ids = (await db.lectures.bulkGet(build.lectures!)).filter((l) => !!l).map((l) => l!.id);
  if (!ids.length) throw new Error("This exam has no lectures left. Link a lecture to it first.");
  const share = (i: number) => Math.floor(build.count / ids.length) + (i < build.count % ids.length ? 1 : 0);
  const usable = async (lectureId: string) => (await db.questions.where({ lectureId }).toArray()).filter((q) => !q.flagged);
  const chosen = async () => new Set((await db.attempts.get(id))?.questionIds ?? []);

  const already = await chosen();
  const { last, seen } = await questionHistory(ids);
  const first: Question[] = [];
  const short: { lectureId: string; need: number }[] = [];
  for (const [i, lectureId] of ids.entries()) {
    const all = await usable(lectureId);
    const room = share(i) - all.filter((q) => already.has(q.id)).length;
    if (room <= 0) continue;
    const fresh = shuffle(all.filter((q) => !seen.has(q.id) && !already.has(q.id)));
    const sata = fresh.filter((q) => q.type === "sata").slice(0, Math.round(room * 0.3));
    const pickedNow = [...sata, ...fresh.filter((q) => q.type === "mc").slice(0, room - sata.length)];
    for (const q of fresh) if (pickedNow.length < room && !pickedNow.includes(q)) pickedNow.push(q);
    first.push(...pickedNow);
    if (pickedNow.length < room) short.push({ lectureId, need: room - pickedNow.length });
  }
  if (!(await append(id, shuffle(first)))) return;

  for (const { lectureId, need } of short) {
    let left = need;
    let open = true;
    await generateQuestions(lectureId, need, Math.round(need * 0.3), {}, async (rows) => {
      const take = shuffle(rows).slice(0, left);
      left -= take.length;
      open = await append(id, take);
      if (!open) throw new Error("Discarded"); // stops the batches that haven't started
    }).catch((e) => {
      if (open) throw e;
    });
    if (open && left > 0) {
      // Missed ones first, then the ones she has seen least.
      const score = (q: Question) => (last.get(q.id) === false ? 0 : 1 + (seen.get(q.id) || 0));
      const have = await chosen();
      open = await append(id, shuffle((await usable(lectureId)).filter((q) => !have.has(q.id))).sort((a, b) => score(a) - score(b)).slice(0, left));
    }
    if (!open) return; // discarded: don't write any more
  }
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
export async function startQuiz(lectureId: string, count: number, sataCount: number, opts: { focus?: string; topics?: string[]; fromNotes?: boolean; exam?: Attempt["exam"] } = {}) {
  const lec = (await db.lectures.get(lectureId))!;
  const label = opts.fromNotes ? `My notes: ${lec.title}` : opts.focus ? `Focus: ${opts.focus}` : opts.topics?.length ? `Topics: ${opts.topics.join(", ")}` : lec.title;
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
    ...(opts.exam ? { exam: opts.exam } : {}),
    build: { lectureId, count, sataCount, focus: opts.focus, topics: opts.topics, fromNotes: opts.fromNotes },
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
      const key = `quiz:${id}`;
      const what = a.exam ? "exam" : build.lectures ? "exam review" : "quiz";
      beginJob({ key, title: a.title, doing: `Writing your ${what}`, done: `Your ${what} is ready`, href: `/quiz/${id}`, estimateMs: 45_000 + 2_500 * build.count });
      await db.attempts.update(id, { build, ...(a.questionIds.length ? {} : { startedAt: Date.now() }) });
      try {
        await (build.lectures ? fillReview(id, build) : fillQuiz(id, build));
        const now = await db.attempts.get(id);
        if (!now || now.finishedAt) {
          // Thrown away, or ended early: nothing left to announce.
          if (now) await db.attempts.update(id, { build: undefined });
          return dropJob(key);
        }
        if (!now.questionIds.length) throw new Error("No questions available yet.");
        await db.attempts.update(id, { build: undefined });
        endJob(key);
      } catch (e) {
        if (await db.attempts.get(id)) endJob(key, e);
        else dropJob(key);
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

/** Exam review: one quiz spread across several lectures. Opens right away and is written in the background. */
export async function startExamReview(lectureIds: string[], count: number, title: string, folderId?: string, exam?: Attempt["exam"]) {
  // Skip lectures deleted since the exam was set up (otherwise the review fails after paying for the others).
  lectureIds = (await db.lectures.bulkGet(lectureIds)).filter((l) => !!l).map((l) => l!.id);
  if (!lectureIds.length) throw new Error("This exam has no lectures left. Link a lecture to it first.");
  const id = uid();
  await db.attempts.add({
    id,
    kind: "review",
    title: title || "Exam review",
    lectureIds,
    questionIds: [],
    answers: {},
    correct: {},
    startedAt: Date.now(),
    ...(folderId ? { folderId } : {}),
    ...(exam ? { exam } : {}),
    build: { lectureId: lectureIds[0], count, sataCount: Math.round(count * 0.3), lectures: lectureIds },
  });
  void buildQuiz(id);
  return id;
}

export function isCorrect(q: Question, selected: number[]) {
  const right = q.options.map((o, i) => (o.correct ? i : -1)).filter((i) => i >= 0);
  return right.length === selected.length && right.every((i) => selected.includes(i));
}

/** Hands in an exam: marks every question at once. Ones she left blank count as wrong, like on a real exam. */
export async function finishExam(id: string) {
  await db.transaction("rw", [db.attempts, db.questions], async () => {
    const a = await db.attempts.get(id);
    if (!a?.exam || a.finishedAt) return;
    const answers: Attempt["answers"] = {};
    const correct: Attempt["correct"] = {};
    for (const q of await db.questions.bulkGet(a.questionIds)) {
      if (!q || q.flagged) continue;
      answers[q.id] = a.answers[q.id] ?? [];
      correct[q.id] = isCorrect(q, answers[q.id]);
    }
    const { startedAt, minutes } = a.exam;
    const now = Date.now();
    // Time ran out while Nursely was closed: it ended then, not when she came back.
    const finishedAt = startedAt && minutes ? Math.min(now, startedAt + minutes * 60_000) : now;
    await db.attempts.update(id, { answers, correct, finishedAt, build: undefined });
  });
}

/** Changes the exam's saved answers in one step, so quick taps can't overwrite each other. */
export async function editExam(id: string, change: (a: Attempt) => void) {
  await db.attempts.where("id").equals(id).modify((a) => {
    if (a.exam && !a.finishedAt) change(a);
  });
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
