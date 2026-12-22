"use client";
import { useSyncExternalStore } from "react";

/**
 * The AI work this browser tab is doing right now. It lives here, not in a page, so the student can use the rest of
 * Nursely while it runs. BackgroundJobs.tsx shows the list and says when something is ready.
 */
export interface Job {
  key: string;
  /** What it is about, e.g. the lecture's title. */
  title: string;
  /** While it runs: "Writing your quiz". */
  doing: string;
  /** When it can be opened: "Your quiz is ready". */
  done: string;
  /** Where the result is. */
  href: string;
  /** ready = there is something to open, but more is still being written. */
  state: "working" | "ready" | "done" | "error";
  error?: string;
  startedAt: number;
  estimateMs: number;
  /** Something quick, like a tutor answer: only listed when she is on another page. */
  quiet?: boolean;
}

let jobs: readonly Job[] = [];
const NONE: readonly Job[] = [];
const listeners = new Set<() => void>();
const set = (next: readonly Job[]) => {
  jobs = next;
  listeners.forEach((l) => l());
};
const patch = (key: string, change: Partial<Job>) => {
  if (jobs.some((j) => j.key === key)) set(jobs.map((j) => (j.key === key ? { ...j, ...change } : j)));
};

export function beginJob(job: Omit<Job, "state" | "startedAt">) {
  set([...jobs.filter((j) => j.key !== job.key), { ...job, state: "working", startedAt: Date.now() }]);
}
/** The first part can be opened; the rest is still coming. */
export function jobReady(key: string, done?: string) {
  if (jobs.some((j) => j.key === key && j.state === "working")) patch(key, { state: "ready", ...(done ? { done } : {}) });
}
export function endJob(key: string, error?: unknown, done?: string) {
  if (error) patch(key, { state: "error", error: error instanceof Error ? error.message : String(error) });
  else patch(key, { state: "done", ...(done ? { done } : {}) });
}
export function dropJob(key: string) {
  if (jobs.some((j) => j.key === key)) set(jobs.filter((j) => j.key !== key));
}

/** Runs AI work as a background job. Never throws: a problem is kept on the job, where the page and the list show it. */
export async function runJob(job: Omit<Job, "state" | "startedAt">, work: () => Promise<unknown>) {
  if (jobs.some((j) => j.key === job.key && (j.state === "working" || j.state === "ready"))) return;
  beginJob(job);
  try {
    await work();
    endJob(job.key);
  } catch (e) {
    endJob(job.key, e);
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useJobs = () => useSyncExternalStore(subscribe, () => jobs, () => NONE);
export function useJob(key: string) {
  const find = () => jobs.find((j) => j.key === key);
  const job = useSyncExternalStore(subscribe, find, () => undefined);
  return { busy: job?.state === "working" || job?.state === "ready", error: job?.state === "error" ? (job.error ?? "") : "", startedAt: job?.startedAt };
}

// ---------- Long guides while they are being written ----------
// The words so far are kept here and only saved to the device every few seconds. Saving them each moment made every
// other page in the app re-read the student's lectures while a guide was being written.
const live = new Map<string, string>();
const liveListeners = new Set<() => void>();
export function setLiveText(key: string, text: string | undefined) {
  if (text === undefined) live.delete(key);
  else live.set(key, text);
  liveListeners.forEach((l) => l());
}
const subscribeLive = (l: () => void) => {
  liveListeners.add(l);
  return () => void liveListeners.delete(l);
};
export const useLiveText = (key: string) => useSyncExternalStore(subscribeLive, () => live.get(key), () => undefined);
