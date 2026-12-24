"use client";
import { db } from "./db";
import { retryLecture, writeFolderGuide, writeFullGuide, writeStory } from "./client";
import { buildQuiz } from "./study";

/** Older than this, she has moved on: don't spend her AI allowance on it without asking. */
const RECENT_MS = 12 * 60 * 60 * 1000;
let checked = false;

/**
 * Picks up AI work that stopped because Nursely was closed or refreshed. Every job below does nothing when it is
 * already running (here or in another tab), and only redoes the part that is missing.
 */
export async function resumeUnfinished() {
  if (checked) return;
  checked = true;
  const recent = (at?: number) => !!at && Date.now() - at < RECENT_MS;
  const [lectures, attempts, folders] = await Promise.all([
    db.lectures.filter((l) => l.status === "processing" || l.fullGuideStatus === "writing" || l.storyStatus === "writing").toArray(),
    db.attempts.filter((a) => !!a.build && !a.build.error && !a.finishedAt).toArray(),
    db.folders.filter((f) => f.guideStatus === "writing").toArray(),
  ]);
  for (const l of lectures) {
    if (l.status === "processing" && recent(l.stepAt)) void retryLecture(l.id);
    if (l.fullGuideStatus === "writing" && recent(l.fullGuideStartedAt)) void writeFullGuide(l.id);
    if (l.storyStatus === "writing" && recent(l.storyStartedAt)) void writeStory(l.id);
  }
  for (const f of folders) if (recent(f.guideStartedAt)) void writeFolderGuide(f.id);
  // One at a time: each quiz already sends several requests at once.
  for (const a of attempts) if (recent(a.startedAt)) await buildQuiz(a.id);
}
