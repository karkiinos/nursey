"use client";
import { useEffect, useState } from "react";
import { recordStudyActivity } from "./plans";

// Visual Study scores, kept in this browser. The "nursely_" prefix means clearDeviceData() removes them too.
const KEY = "nursely_visual_v1";
const STEPS = [1, 3, 7, 14, 30]; // days until the next review

export interface SetProgress {
  best: number;
  step: number;
  due: number;
}
export type VisualProgress = Record<string, SetProgress>;

function read(): VisualProgress {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
    return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

/** Saves a finished test and returns how many days until the next review. */
export function saveScore(setId: string, percent: number) {
  const all = read();
  const old = all[setId];
  let step = 0;
  // Passing again before the review is due keeps the same gap; passing on time makes it longer.
  if (percent >= 80 && old) step = Date.now() < old.due ? old.step : Math.min(old.step + 1, STEPS.length - 1);
  const due = new Date();
  due.setHours(0, 0, 0, 0);
  due.setDate(due.getDate() + STEPS[step]);
  all[setId] = { best: Math.max(percent, old?.best ?? 0), step, due: due.getTime() };
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // Storage is blocked: the test still works, it just isn't remembered.
  }
  recordStudyActivity();
  return STEPS[step];
}

export function useVisualProgress() {
  const [progress, setProgress] = useState<VisualProgress>({});
  useEffect(() => setProgress(read()), []);
  return progress;
}
